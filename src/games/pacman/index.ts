import type {
  GameModule, GameInstance, GameHost, Services, InputFrame,
} from '../../runtime/GameModule.js';
import { TILE, type Dir, tileFromPx, oppositeDir } from './entities.js';
import {
  initialDots, initialPellets, key, isTunnel,
  HOUSE_DOOR_TILE, HOUSE_CENTER,
} from './maze.js';
import { makePac, stepPac, type PacState } from './pac.js';
import {
  makeGhost, stepGhost, type GhostState, type GhostName,
  blinkyTarget, pinkyTarget, inkyTarget, clydeTarget, SCATTER_TARGETS,
} from './ghost.js';
import {
  makePhase, advancePhase, startFrightened, isFrightened, type PhaseState,
} from './phase.js';
import { levelConfig, speedFromPct } from './level.js';
import {
  DOT_SCORE, PELLET_SCORE, FRUIT_DURATION_MS,
  ghostChainScore, fruitSpawnAt, shouldGrantExtraLife,
} from './pickups.js';
import { fitToCanvas, drawScene, type Scene } from './render.js';
import type { PacFrame, GhostBodyFrame } from './sprites.js';
import { makeAttract } from './attract.js';

// ─── Top-level phase timing constants ─────────────────────────────────────────
const READY_MS               = 2000;
const DEATH_MS               = 1600;
const RESPAWN_READY_MS       = 1500;
const LEVEL_CLEAR_MS         = 2000;
const GHOST_EAT_FREEZE_MS    = 1000;
const GAMEOVER_HOLD_MS       = 1500;

// ─── Fruit spawn tile ──────────────────────────────────────────────────────────
const FRUIT_TILE = { x: 13, y: 17 };

// ─── Top-level phase machine ───────────────────────────────────────────────────
type TopPhase =
  | { kind: 'ready';         remainingMs: number }
  | { kind: 'playing' }
  | { kind: 'ghostEatFreeze'; remainingMs: number; ghostName: GhostName; popupX: number; popupY: number; popupScore: number }
  | { kind: 'dying'; sub: 'freeze'; remainingMs: number }
  | { kind: 'dying'; sub: 'death';  remainingMs: number }
  | { kind: 'respawnReady';  remainingMs: number }
  | { kind: 'levelClear';    remainingMs: number }
  | { kind: 'over';          remainingMs: number };

// ─── Fruit state ──────────────────────────────────────────────────────────────
interface FruitState {
  x: number;
  y: number;
  kind: string;
  remainingMs: number;
}

class PacmanInstance implements GameInstance {
  private pac: PacState;
  private ghosts: GhostState[];
  private phase: PhaseState;
  private top: TopPhase;
  private level: number;
  private score: number;
  private highScore: number;
  private lives: number;
  private dots: Set<string>;
  private pellets: Set<string>;
  private dotsEaten: number;        // cumulative for fruit spawn trigger
  private fruit: FruitState | null;
  private fruitHistory: string[];
  private ghostEatChain: number;
  private paused: boolean;
  private pelletBlinkAccum: number;
  private pelletBlinkOn: boolean;
  private pacAnimAccum: number;
  private pacFrame: PacFrame;
  private ghostBodyAccum: number;
  private ghostBodyFrame: GhostBodyFrame;
  private globalCounter: number;
  private globalCounterActive: boolean;
  private noDotMs: number;          // house-release timeout counter

  testHooks: { forceGameOver: () => void };

  constructor(private host: GameHost, private services: Services) {
    this.level = 1;
    this.score = 0;
    this.highScore = this.services.scores.get()[0]?.score ?? 0;
    this.lives = 3;
    this.paused = false;
    this.pelletBlinkAccum = 0;
    this.pelletBlinkOn = true;
    this.pacAnimAccum = 0;
    this.pacFrame = 'open';
    this.ghostBodyAccum = 0;
    this.ghostBodyFrame = 0;
    this.globalCounter = 0;
    this.globalCounterActive = false;
    this.noDotMs = 0;
    this.ghostEatChain = 0;
    this.fruit = null;
    this.fruitHistory = [];

    const { dots, pellets, pac, ghosts, phase } = this.buildLevel(this.level);
    this.dots = dots;
    this.pellets = pellets;
    this.dotsEaten = 0;
    this.pac = pac;
    this.ghosts = ghosts;
    this.phase = phase;
    this.top = { kind: 'ready', remainingMs: READY_MS };

    this.testHooks = {
      forceGameOver: () => {
        this.top = { kind: 'over', remainingMs: GAMEOVER_HOLD_MS };
      },
    };

    this.services.audio.play('start-game');
  }

  private buildLevel(level: number) {
    const dots = initialDots();
    const pellets = initialPellets();
    const pac = makePac();
    const ghosts: GhostState[] = [
      makeGhost('blinky'),
      makeGhost('pinky'),
      makeGhost('inky'),
      makeGhost('clyde'),
    ];
    const phase = makePhase(level);
    return { dots, pellets, pac, ghosts, phase };
  }

  pause(): void { this.paused = true; }
  resume(): void { this.paused = false; }
  teardown(): void {}

  // ─── Tick ────────────────────────────────────────────────────────────────────

  tick(dtMs: number, input: InputFrame): void {
    if (this.paused) return;

    // Animate pellet blink always.
    this.pelletBlinkAccum += dtMs;
    if (this.pelletBlinkAccum >= 250) {
      this.pelletBlinkAccum -= 250;
      this.pelletBlinkOn = !this.pelletBlinkOn;
    }

    // Ghost body animation.
    this.ghostBodyAccum += dtMs;
    if (this.ghostBodyAccum >= 250) {
      this.ghostBodyAccum -= 250;
      this.ghostBodyFrame = this.ghostBodyFrame === 0 ? 1 : 0;
    }

    switch (this.top.kind) {
      case 'ready':
        this.tickReady(dtMs);
        break;
      case 'playing':
        this.tickPlaying(dtMs, input);
        break;
      case 'ghostEatFreeze':
        this.tickGhostEatFreeze(dtMs);
        break;
      case 'dying':
        this.tickDying(dtMs);
        break;
      case 'respawnReady':
        this.tickRespawnReady(dtMs);
        break;
      case 'levelClear':
        this.tickLevelClear(dtMs);
        break;
      case 'over':
        this.tickOver(dtMs);
        break;
    }
  }

  private tickReady(dtMs: number): void {
    const t = this.top as { kind: 'ready'; remainingMs: number };
    const remaining = t.remainingMs - dtMs;
    if (remaining <= 0) {
      this.top = { kind: 'playing' };
    } else {
      this.top = { kind: 'ready', remainingMs: remaining };
    }
  }

  private tickPlaying(dtMs: number, input: InputFrame): void {
    // Advance scatter/chase schedule.
    const prevPhase = this.phase;
    this.phase = advancePhase(this.phase, dtMs);

    // Sync ghost modes.
    if (this.phase.justReversed) {
      // Reverse all non-eaten, non-house ghosts and update their mode.
      for (const g of this.ghosts) {
        if (g.mode === 'eaten' || g.mode === 'inHouse' || g.mode === 'leavingHouse') continue;
        g.dir = oppositeDir(g.dir);
        g.mode = this.phase.mode;
      }
    } else {
      // Only update scatter/chase ghosts (not eaten/frightened/house).
      for (const g of this.ghosts) {
        if (g.mode === 'scatter' || g.mode === 'chase') {
          g.mode = this.phase.mode;
        }
      }
    }

    // If frightened ended (was frightened, now not), un-frighten ghosts.
    if (isFrightened(prevPhase) && !isFrightened(this.phase)) {
      for (const g of this.ghosts) {
        if (g.mode === 'frightened') g.mode = this.phase.mode;
      }
      this.ghostEatChain = 0;
    }

    // Handle pac direction from input.
    this.handleInput(input);

    // Move pac.
    const cfg = levelConfig(this.level);
    const pacSpeed = isFrightened(this.phase)
      ? speedFromPct(cfg.pacFrightSpeedPct)
      : speedFromPct(cfg.pacSpeedPct);
    this.pac = stepPac(this.pac, pacSpeed, dtMs);

    // Pac animation.
    this.pacAnimAccum += dtMs;
    const pacAnimInterval = 100;
    if (this.pac.moving) {
      if (this.pacAnimAccum >= pacAnimInterval) {
        this.pacAnimAccum -= pacAnimInterval;
        // Cycle: open → half → closed → half → open …
        if (this.pacFrame === 'open') this.pacFrame = 'half';
        else if (this.pacFrame === 'half') this.pacFrame = 'closed';
        else this.pacFrame = 'open';
      }
    } else {
      this.pacFrame = 'open';
      this.pacAnimAccum = 0;
    }

    // Handle pickups.
    this.handlePickups();

    // Fruit timeout.
    if (this.fruit) {
      this.fruit.remainingMs -= dtMs;
      if (this.fruit.remainingMs <= 0) this.fruit = null;
    }

    // House release.
    this.tickHouseRelease(dtMs);

    // Move ghosts.
    this.tickGhosts(dtMs);

    // Check ghost collision.
    this.checkGhostCollision();

    // Check win condition.
    if (this.dots.size === 0 && this.pellets.size === 0) {
      this.top = { kind: 'levelClear', remainingMs: LEVEL_CLEAR_MS };
      this.services.audio.play('tetris-clear');
    }
  }

  private handleInput(input: InputFrame): void {
    let wantDir: Dir | null = null;
    if (input.held.has('left')  || input.axis.x < -0.3) wantDir = 'left';
    else if (input.held.has('right') || input.axis.x >  0.3) wantDir = 'right';
    else if (input.held.has('up')    || input.axis.y < -0.3) wantDir = 'up';
    else if (input.held.has('down')  || input.axis.y >  0.3) wantDir = 'down';
    if (wantDir !== null) {
      this.pac = { ...this.pac, wantDir };
    }
  }

  private handlePickups(): void {
    // Use center tile for collection.
    const cx = tileFromPx(this.pac.x);
    const cy = tileFromPx(this.pac.y);

    const dotKey = key(cx, cy);
    if (this.dots.has(dotKey)) {
      this.dots.delete(dotKey);
      this.dotsEaten += 1;
      this.noDotMs = 0;
      const prev = this.score;
      this.score += DOT_SCORE;
      if (shouldGrantExtraLife(prev, this.score)) {
        this.lives += 1;
        this.services.audio.play('highscore');
      }
      this.services.audio.play('pac-chomp');

      if (!this.globalCounterActive) {
        // Increment personal counter of most preferred caged ghost.
        this.incrementPersonalCounter();
      } else {
        this.globalCounter += 1;
      }

      if (fruitSpawnAt(this.dotsEaten) && this.fruit === null) {
        const cfg = levelConfig(this.level);
        this.fruit = {
          x: FRUIT_TILE.x * TILE + TILE / 2,
          y: FRUIT_TILE.y * TILE + TILE / 2,
          kind: cfg.fruit.kind,
          remainingMs: FRUIT_DURATION_MS,
        };
      }
    }

    const pelletKey = key(cx, cy);
    if (this.pellets.has(pelletKey)) {
      this.pellets.delete(pelletKey);
      this.dotsEaten += 1;
      this.noDotMs = 0;
      const prev = this.score;
      this.score += PELLET_SCORE;
      if (shouldGrantExtraLife(prev, this.score)) {
        this.lives += 1;
        this.services.audio.play('highscore');
      }
      this.services.audio.play('pac-power');

      const cfg = levelConfig(this.level);
      this.phase = startFrightened(this.phase, cfg.frightenedMs);
      this.ghostEatChain = 0;

      // Frighten all non-house ghosts and reverse them.
      for (const g of this.ghosts) {
        if (g.mode === 'inHouse' || g.mode === 'leavingHouse' || g.mode === 'eaten') continue;
        g.mode = 'frightened';
        g.dir = oppositeDir(g.dir);
      }

      if (!this.globalCounterActive) {
        this.incrementPersonalCounter();
      } else {
        this.globalCounter += 1;
      }

      if (fruitSpawnAt(this.dotsEaten) && this.fruit === null) {
        const cfg2 = levelConfig(this.level);
        this.fruit = {
          x: FRUIT_TILE.x * TILE + TILE / 2,
          y: FRUIT_TILE.y * TILE + TILE / 2,
          kind: cfg2.fruit.kind,
          remainingMs: FRUIT_DURATION_MS,
        };
      }
    }

    // Check fruit pickup.
    if (this.fruit) {
      const fx = tileFromPx(this.fruit.x);
      const fy = tileFromPx(this.fruit.y);
      if (fx === cx && fy === cy) {
        const cfg = levelConfig(this.level);
        const prev = this.score;
        this.score += cfg.fruit.score;
        if (shouldGrantExtraLife(prev, this.score)) {
          this.lives += 1;
          this.services.audio.play('highscore');
        }
        this.services.audio.play('pac-eat-fruit');
        this.fruitHistory.push(cfg.fruit.kind);
        if (this.fruitHistory.length > 7) this.fruitHistory.shift();
        this.fruit = null;
      }
    }
  }

  private incrementPersonalCounter(): void {
    // Order: pinky → inky → clyde; only the most preferred caged ghost gets the increment.
    const order: GhostName[] = ['pinky', 'inky', 'clyde'];
    for (const name of order) {
      const g = this.ghosts.find(gh => gh.name === name);
      if (g && g.mode === 'inHouse') {
        g.dotCounter += 1;
        break;
      }
    }
  }

  private tickHouseRelease(dtMs: number): void {
    this.noDotMs += dtMs;
    const cfg = levelConfig(this.level);

    const releaseOrder: GhostName[] = ['pinky', 'inky', 'clyde'];
    for (const name of releaseOrder) {
      const g = this.ghosts.find(gh => gh.name === name);
      if (!g || g.mode !== 'inHouse') continue;

      let shouldRelease = false;

      if (this.noDotMs >= 4000) {
        shouldRelease = true;
        this.noDotMs = 0;
      } else if (this.globalCounterActive) {
        if (name === 'pinky'  && this.globalCounter >= 7)  shouldRelease = true;
        if (name === 'inky'   && this.globalCounter >= 17) shouldRelease = true;
        if (name === 'clyde'  && this.globalCounter >= 32) shouldRelease = true;
      } else {
        const threshold = cfg.releaseDots[name as 'inky' | 'clyde'] ?? 0;
        if (g.dotCounter >= threshold) shouldRelease = true;
      }

      if (shouldRelease) {
        g.mode = 'leavingHouse';
        break; // only release one at a time
      }
    }

    if (this.globalCounterActive && this.globalCounter >= 32) {
      this.globalCounterActive = false;
      this.globalCounter = 0;
    }
  }

  private tickGhosts(dtMs: number): void {
    const cfg = levelConfig(this.level);
    const pacTile = { x: tileFromPx(this.pac.x), y: tileFromPx(this.pac.y) };
    const blinky = this.ghosts.find(g => g.name === 'blinky')!;
    const blinkyTile = { x: tileFromPx(blinky.x), y: tileFromPx(blinky.y) };

    const dotsLeft = this.dots.size + this.pellets.size;

    for (let i = 0; i < this.ghosts.length; i++) {
      const g = this.ghosts[i]!;

      if (g.mode === 'inHouse') continue;

      let target = SCATTER_TARGETS[g.name];
      let speed = speedFromPct(cfg.ghostSpeedPct);

      if (g.mode === 'leavingHouse') {
        // Navigate to door, then switch to current phase mode.
        target = HOUSE_DOOR_TILE;
        speed = speedFromPct(cfg.ghostSpeedPct);
        const dist = Math.abs(g.x - (HOUSE_DOOR_TILE.x * TILE + TILE / 2))
                   + Math.abs(g.y - (HOUSE_DOOR_TILE.y * TILE + TILE / 2));
        if (dist < TILE) {
          this.ghosts[i] = { ...g, mode: this.phase.mode, dir: 'left' };
          continue;
        }
      } else if (g.mode === 'eaten') {
        target = HOUSE_CENTER;
        speed = speedFromPct(cfg.ghostSpeedPct + 50); // eaten ghosts move fast
        const dist = Math.abs(g.x - (HOUSE_CENTER.x * TILE + TILE / 2))
                   + Math.abs(g.y - (HOUSE_CENTER.y * TILE + TILE / 2));
        if (dist < TILE) {
          // Back to current phase mode (respawn).
          this.ghosts[i] = { ...g, mode: this.phase.mode };
          continue;
        }
      } else if (g.mode === 'frightened') {
        speed = speedFromPct(cfg.ghostFrightSpeedPct);
        target = SCATTER_TARGETS[g.name]; // doesn't matter for frightened (random)
      } else {
        // scatter or chase
        if (g.mode === 'chase') {
          if (g.name === 'blinky') target = blinkyTarget(pacTile, this.pac.dir);
          else if (g.name === 'pinky') target = pinkyTarget(pacTile, this.pac.dir);
          else if (g.name === 'inky')  target = inkyTarget(pacTile, this.pac.dir, blinkyTile);
          else if (g.name === 'clyde') target = clydeTarget({ x: tileFromPx(g.x), y: tileFromPx(g.y) }, pacTile);
        }

        // Elroy speed boost for blinky — only when all ghosts are out of the house.
        const anyHousebound = this.ghosts.some(gh =>
          gh.mode === 'inHouse' || gh.mode === 'leavingHouse');
        if (g.name === 'blinky' && !anyHousebound && (g.mode === 'chase' || g.mode === 'scatter')) {
          if (dotsLeft <= cfg.elroy2DotsLeft) speed = speedFromPct(cfg.elroy2SpeedPct);
          else if (dotsLeft <= cfg.elroy1DotsLeft) speed = speedFromPct(cfg.elroy1SpeedPct);
        }
      }

      // Tunnel speed limit applies to all modes except eaten.
      const ghostTile = { x: tileFromPx(g.x), y: tileFromPx(g.y) };
      if (isTunnel(ghostTile.x, ghostTile.y) && g.mode !== 'eaten') {
        speed = Math.min(speed, speedFromPct(cfg.ghostTunnelSpeedPct));
      }

      this.ghosts[i] = stepGhost(g, speed, dtMs, target, Math.random);
    }
  }

  private checkGhostCollision(): void {
    const pacTx = tileFromPx(this.pac.x);
    const pacTy = tileFromPx(this.pac.y);

    for (let i = 0; i < this.ghosts.length; i++) {
      const g = this.ghosts[i]!;
      if (g.mode === 'eaten' || g.mode === 'inHouse' || g.mode === 'leavingHouse') continue;

      const gTx = tileFromPx(g.x);
      const gTy = tileFromPx(g.y);
      if (gTx !== pacTx || gTy !== pacTy) continue;

      if (g.mode === 'frightened') {
        // Eat the ghost.
        this.ghostEatChain += 1;
        const eatScore = ghostChainScore(this.ghostEatChain);
        const prev = this.score;
        this.score += eatScore;
        if (shouldGrantExtraLife(prev, this.score)) {
          this.lives += 1;
          this.services.audio.play('highscore');
        }
        this.services.audio.play('pac-eat-ghost');
        this.ghosts[i] = { ...g, mode: 'eaten' };
        this.top = {
          kind: 'ghostEatFreeze',
          remainingMs: GHOST_EAT_FREEZE_MS,
          ghostName: g.name,
          popupX: g.x,
          popupY: g.y,
          popupScore: eatScore,
        };
        return;
      } else if (g.mode === 'scatter' || g.mode === 'chase') {
        // Pac dies — start with world freeze, then death animation.
        this.top = { kind: 'dying', sub: 'freeze', remainingMs: GHOST_EAT_FREEZE_MS };
        this.services.audio.play('life-lost');
        this.services.vibrate?.([60]);
        return;
      }
    }
  }

  private tickGhostEatFreeze(dtMs: number): void {
    const t = this.top as { kind: 'ghostEatFreeze'; remainingMs: number; ghostName: GhostName; popupX: number; popupY: number; popupScore: number };
    const remaining = t.remainingMs - dtMs;
    if (remaining <= 0) {
      this.top = { kind: 'playing' };
    } else {
      this.top = { ...t, remainingMs: remaining };
    }
  }

  private tickDying(dtMs: number): void {
    const t = this.top as { kind: 'dying'; sub: 'freeze' | 'death'; remainingMs: number };
    const remaining = t.remainingMs - dtMs;
    if (t.sub === 'freeze') {
      if (remaining <= 0) {
        // Freeze over — start death animation.
        this.top = { kind: 'dying', sub: 'death', remainingMs: DEATH_MS };
      } else {
        this.top = { kind: 'dying', sub: 'freeze', remainingMs: remaining };
      }
      return;
    }
    // sub === 'death'
    if (remaining <= 0) {
      this.lives -= 1;
      if (this.lives <= 0) {
        this.top = { kind: 'over', remainingMs: GAMEOVER_HOLD_MS };
        this.services.audio.play('gameover');
      } else {
        this.respawn();
        this.top = { kind: 'respawnReady', remainingMs: RESPAWN_READY_MS };
      }
    } else {
      this.top = { kind: 'dying', sub: 'death', remainingMs: remaining };
    }
  }

  private tickRespawnReady(dtMs: number): void {
    const t = this.top as { kind: 'respawnReady'; remainingMs: number };
    const remaining = t.remainingMs - dtMs;
    if (remaining <= 0) {
      this.top = { kind: 'playing' };
    } else {
      this.top = { kind: 'respawnReady', remainingMs: remaining };
    }
  }

  private tickLevelClear(dtMs: number): void {
    const t = this.top as { kind: 'levelClear'; remainingMs: number };
    const remaining = t.remainingMs - dtMs;
    if (remaining <= 0) {
      this.advanceLevel();
    } else {
      this.top = { kind: 'levelClear', remainingMs: remaining };
    }
  }

  private tickOver(dtMs: number): void {
    const t = this.top as { kind: 'over'; remainingMs: number };
    if (t.remainingMs <= 0) return; // already fired exit
    const remaining = t.remainingMs - dtMs;
    if (remaining <= 0) {
      this.top = { kind: 'over', remainingMs: 0 };
      this.services.exit('gameover', this.score);
    } else {
      this.top = { kind: 'over', remainingMs: remaining };
    }
  }

  private respawn(): void {
    this.pac = makePac();
    this.ghosts = [
      makeGhost('blinky'),
      makeGhost('pinky'),
      makeGhost('inky'),
      makeGhost('clyde'),
    ];
    this.phase = makePhase(this.level);
    this.globalCounterActive = true;
    this.globalCounter = 0;
    this.noDotMs = 0;
    this.ghostEatChain = 0;
    this.fruit = null;
  }

  private advanceLevel(): void {
    this.level += 1;
    const { dots, pellets, pac, ghosts, phase } = this.buildLevel(this.level);
    this.dots = dots;
    this.pellets = pellets;
    this.dotsEaten = 0;
    this.pac = pac;
    this.ghosts = ghosts;
    this.phase = phase;
    this.globalCounterActive = false;
    this.globalCounter = 0;
    this.noDotMs = 0;
    this.ghostEatChain = 0;
    this.fruit = null;
    this.top = { kind: 'ready', remainingMs: READY_MS };
  }

  // ─── Render ──────────────────────────────────────────────────────────────────

  render(ctx: CanvasRenderingContext2D): void {
    const cw = this.host.canvas.width;
    const ch = this.host.canvas.height;
    ctx.save();
    fitToCanvas(ctx, cw, ch);

    const top = this.top;

    // Determine pac visibility.
    let pacVisible = true;
    let pacFrame: PacFrame = this.pacFrame;
    if (top.kind === 'dying') {
      if (top.sub === 'freeze') {
        // World is frozen — pac is still visible.
        pacVisible = true;
        pacFrame = this.pacFrame;
      } else {
        // sub === 'death': run death animation.
        const progress = 1 - (top.remainingMs / DEATH_MS);
        if (progress < 0.33) pacFrame = 'open';
        else if (progress < 0.66) pacFrame = 'half';
        else pacVisible = false;
      }
    } else if (top.kind === 'ghostEatFreeze') {
      pacVisible = false;
    }

    // Determine overlay.
    let overlay: Scene['overlay'] = 'none';
    if (top.kind === 'ready' || top.kind === 'respawnReady') overlay = 'ready';
    else if (top.kind === 'over') overlay = 'gameOver';
    else if (top.kind === 'levelClear') overlay = 'levelClear';

    // Level clear flashing (white maze).
    const levelClearWhite = top.kind === 'levelClear'
      && Math.floor((LEVEL_CLEAR_MS - top.remainingMs) / 200) % 2 === 1;

    // Ghost eat freeze: hide the eaten ghost (show popup instead).
    const hiddenGhostName: GhostName | null = top.kind === 'ghostEatFreeze' ? top.ghostName : null;
    const ghostEatPopup: Scene['ghostEatPopup'] = top.kind === 'ghostEatFreeze'
      ? { x: top.popupX, y: top.popupY, score: top.popupScore }
      : null;

    // Frightened flash: when frightened countdown < (flashes * 2 * interval).
    const frightFlashInterval = 333; // ms per half-cycle
    const fright = this.phase.frightenedMs;
    const cfg = levelConfig(this.level);
    const flashThreshold = cfg.frightenedFlashes * 2 * frightFlashInterval;
    const frightenedFlashing = fright > 0 && fright < flashThreshold;
    const flashOn = frightenedFlashing && Math.floor(fright / frightFlashInterval) % 2 === 0;

    const ghosts: Scene['ghosts'] = this.ghosts.map(g => {
      let rendering: 'normal' | 'frightenedBlue' | 'frightenedFlash' | 'eaten' = 'normal';
      if (g.mode === 'eaten') rendering = 'eaten';
      else if (g.mode === 'frightened') {
        rendering = flashOn ? 'frightenedFlash' : 'frightenedBlue';
      }
      const visible = g.name !== hiddenGhostName;
      return {
        name: g.name,
        x: g.x,
        y: g.y,
        dir: g.dir,
        bodyFrame: this.ghostBodyFrame,
        rendering,
        visible,
      };
    });

    const scene: Scene = {
      pacX: this.pac.x,
      pacY: this.pac.y,
      pacDir: this.pac.dir,
      pacFrame,
      pacVisible,
      ghosts,
      dots: this.dots,
      pellets: this.pellets,
      pelletBlinkOn: this.pelletBlinkOn,
      fruit: this.fruit
        ? { x: this.fruit.x, y: this.fruit.y, kind: this.fruit.kind }
        : null,
      score: this.score,
      highScore: Math.max(this.highScore, this.score),
      level: this.level,
      lives: this.lives,
      fruitHistory: this.fruitHistory,
      overlay,
      levelClearWhite,
      ghostEatPopup,
    };

    drawScene(ctx, scene);
    ctx.restore();

    if (this.paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, cw, ch);
      ctx.fillStyle = '#ffe600';
      ctx.font = '14px "Press Start 2P", monospace';
      ctx.fillText('PAUSED', cw / 2 - 36, ch / 2);
    }
  }
}

const pacman: GameModule = {
  meta: { id: 'pacman', title: 'PACMAN', paletteHint: ['#ffe600', '#ff0000', '#ffb8de'] },
  mount(host, services) { return new PacmanInstance(host, services); },
  attract(canvas) { return makeAttract(canvas); },
};

export default pacman;
