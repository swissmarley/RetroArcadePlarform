import type {
  GameModule, GameInstance, GameHost, Services, InputFrame,
} from '../../runtime/GameModule.js';
import {
  TILE, PLAYFIELD_W, PLAYFIELD_H, FULL_W, FULL_H, HUD_H, type Dir,
} from './entities.js';
import {
  type StageDef, type StageGrid, getStage, difficultyMultiplier,
} from './stages.js';
import {
  type MarioState, createMario, tickMario, startDeath, collectHammer,
  marioHitbox, circlesOverlap,
} from './mario.js';
import {
  type DKState, type BarrelState, type FireballState, type OilDrumState,
  createDK, tickDK, spawnBarrel, tickBarrel,
  createOilDrums, tickOilDrums,
  tickFireball, createFireball,
  barrelHitbox, fireballHitbox, canSmashBarrel,
} from './enemies.js';
import { drawScene, fitToCanvas, type Scene, clearBgCache } from './render.js';
import { ensureSheets } from './sprites.js';
import './sprites-real.js'; // kick off real-asset loading at game start
import { makeAttract } from './attract.js';

// ─── Phase machine ───────────────────────────────────────────────────────────────
type TopPhase =
  | { kind: 'ready'; remainingMs: number }
  | { kind: 'playing' }
  | { kind: 'dying'; remainingMs: number }
  | { kind: 'dead' }
  | { kind: 'respawnReady'; remainingMs: number }
  | { kind: 'stageClear'; remainingMs: number }
  | { kind: 'over'; remainingMs: number };

// ─── Timing ────────────────────────────────────────────────────────────────────
const READY_MS = 2000;
const DEATH_MS = 2000;
const RESPAWN_READY_MS = 1500;
const STAGE_CLEAR_MS = 2500;
const GAMEOVER_HOLD_MS = 2500;
const PAULINE_REACH_DIST = 14;
const JUMP_OVER_BARREL_DY = 8; // vertical clearance to count as jumped

function seededRng(seed = 0xD1970): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function removeHammerFromGrid(grid: StageGrid, tx: number, ty: number): void {
  const row = grid[ty];
  if (!row || row[tx] !== 'H') return;
  grid[ty] = row.substring(0, tx) + '#' + row.substring(tx + 1);
}

function copyGrid(src: StageGrid): StageGrid {
  return src.map(r => r);
}

class DonkeyKongInstance implements GameInstance {
  private host: GameHost;
  private services: Services;
  private rng: () => number;
  private paused = false;

  // Stage
  private stageNum = 1;
  private stage: StageDef;
  private grid: StageGrid;

  // Entities
  private mario: MarioState;
  private dk: DKState;
  private barrels: BarrelState[] = [];
  private fireballs: FireballState[] = [];
  private oilDrums: OilDrumState[] = [];
  private hammerPickups: { x: number; y: number; tx: number; ty: number }[] = [];

  // Meta
  private score = 0;
  private lives = 3;
  private level = 1;
  private phase: TopPhase = { kind: 'ready', remainingMs: READY_MS };
  private overlay: Scene['overlay'] = 'ready';
  private overlayBlink = false;
  private flashWhite = false;
  private bonusItems: string[] = [];
  private highScore = 0;

  // Animation accumulators
  private animAccum = 0;

  constructor(host: GameHost, services: Services, rng = Math.random) {
    this.host = host;
    this.services = services;
    this.rng = rng;
    this.stage = getStage(this.stageNum);
    this.grid = copyGrid(this.stage.grid);
    this.mario = createMario(this.stage.marioSpawn.x, this.stage.marioSpawn.y);
    this.dk = createDK(this.stage, this.level);
    this.oilDrums = createOilDrums(this.grid);
    this.scanHammers();
    this.services.audio.play('start-game');
    ensureSheets().catch(() => {});
    const hs = this.services.scores.get();
    this.highScore = hs.length ? hs[0]!.score : 0;
  }

  private scanHammers(): void {
    this.hammerPickups = [];
    for (let ty = 0; ty < this.grid.length; ty++) {
      const row = this.grid[ty]!;
      for (let tx = 0; tx < row.length; tx++) {
        if (row[tx] === 'H') {
          this.hammerPickups.push({
            x: tx * TILE + TILE / 2,
            y: ty * TILE + TILE,
            tx, ty,
          });
        }
      }
    }
  }

  pause(): void { this.paused = true; }
  resume(): void { this.paused = false; }
  teardown(): void { clearBgCache(); }

  tick(dtMs: number, input: InputFrame): void {
    if (this.paused) return;
    const dt = dtMs;

    this.animAccum += dt;
    this.overlayBlink = Math.floor(this.animAccum / 400) % 2 === 0;

    switch (this.phase.kind) {
      case 'ready':
        this.tickReady(dt);
        break;
      case 'playing':
        this.tickPlaying(dt, input);
        break;
      case 'dying':
        this.tickDying(dt);
        break;
      case 'dead':
        this.tickDead();
        break;
      case 'respawnReady':
        this.tickRespawnReady(dt);
        break;
      case 'stageClear':
        this.tickStageClear(dt);
        break;
      case 'over':
        this.tickOver(dt);
        break;
    }
  }

  private tickReady(dt: number): void {
    const remaining = (this.phase as Extract<TopPhase, { kind: 'ready' }>).remainingMs - dt;
    if (remaining <= 0) {
      this.phase = { kind: 'playing' };
      this.overlay = 'none';
    } else {
      this.phase = { kind: 'ready', remainingMs: remaining };
      this.overlay = 'ready';
    }
  }

  private tickPlaying(dt: number, input: InputFrame): void {
    // ── DK ──
    const spawn = tickDK(this.dk, dt);
    if (spawn) {
      const dir: Dir = this.rng() < 0.5 ? 'left' : 'right';
      this.barrels.push(spawnBarrel(this.dk.x, this.dk.y, 'normal', dir));
    }

    // ── Mario ──
    const marioResult = tickMario(this.mario, dt, input, this.grid);
    if (marioResult.hammerCollected) {
      removeHammerFromGrid(this.grid, marioResult.hammerTileX!, marioResult.hammerTileY!);
      collectHammer(this.mario);
      this.score += 50;
      this.removeHammerPickup(marioResult.hammerTileX!, marioResult.hammerTileY!);
    }

    // Difficulty scales enemy time (and therefore velocity) per level. DK's
    // throw cadence has its own scaling inside `dkThrowInterval`, so this
    // multiplier only affects barrels, fireballs, and the oil-drum spawner.
    const enemyDt = dt * difficultyMultiplier(this.level);

    // ── Oil drums ──
    const newFires = tickOilDrums(this.oilDrums, enemyDt);
    for (const f of newFires) {
      // Spawn fireballs moving toward Mario
      f.dir = f.x < this.mario.x ? 'right' : 'left';
      f.velX = (f.dir === 'right' ? 1 : -1) * 30;
      this.fireballs.push(f);
    }

    // ── Barrels ──
    for (const b of this.barrels) {
      tickBarrel(b, enemyDt, this.grid, this.rng);
    }
    this.barrels = this.barrels.filter(b => b.alive);

    // ── Fireballs ──
    for (const f of this.fireballs) {
      tickFireball(f, enemyDt, this.grid, this.mario.x, this.mario.y, this.rng);
    }
    this.fireballs = this.fireballs.filter(f => f.alive);

    // ── Hammer smash ──
    if (this.mario.hammerTimer > 0) {
      const hx = this.mario.x + (this.mario.dir === 'right' ? 10 : -10);
      const hy = this.mario.y - 4;
      for (let i = this.barrels.length - 1; i >= 0; i--) {
        if (canSmashBarrel(hx, hy, this.barrels[i]!)) {
          this.barrels.splice(i, 1);
          this.score += 300;
          this.services.audio.play('brick-break');
        }
      }
      for (let i = this.fireballs.length - 1; i >= 0; i--) {
        const fb = this.fireballs[i]!;
        if (circlesOverlap({ x: hx, y: hy, radius: 14 }, fireballHitbox(fb))) {
          this.fireballs.splice(i, 1);
          this.score += 200;
          this.services.audio.play('brick-break');
        }
      }
    }

    // ── Mario vs hazards ──
    if (this.mario.phase !== 'death' && this.mario.phase !== 'dead') {
      const mHit = marioHitbox(this.mario);
      for (const b of this.barrels) {
        const bHit = barrelHitbox(b);
        const overlap = circlesOverlap(mHit, bHit);
        if (overlap) {
          // If Mario is jumping over barrel (going up and above it), award points instead
          if (this.mario.phase === 'jump' && this.mario.velY < 0 && this.mario.y < b.y - JUMP_OVER_BARREL_DY) {
            this.score += 100;
            this.services.audio.play('wall-bounce');
          } else {
            startDeath(this.mario);
            this.services.audio.play('life-lost');
            this.phase = { kind: 'dying', remainingMs: DEATH_MS };
            this.overlay = 'none';
          }
          break;
        }
      }
      for (const f of this.fireballs) {
        if (circlesOverlap(mHit, fireballHitbox(f))) {
          startDeath(this.mario);
          this.services.audio.play('life-lost');
          this.phase = { kind: 'dying', remainingMs: DEATH_MS };
          this.overlay = 'none';
          break;
        }
      }
    }

    // ── Reach Pauline? ──
    if (this.mario.phase !== 'death' && this.mario.phase !== 'dead') {
      const dx = this.mario.x - this.stage.paulinePos.x;
      const dy = this.mario.y - this.stage.paulinePos.y;
      if (Math.sqrt(dx * dx + dy * dy) < PAULINE_REACH_DIST) {
        this.score += 1000;
        this.flashWhite = true;
        this.phase = { kind: 'stageClear', remainingMs: STAGE_CLEAR_MS };
        this.overlay = 'stageClear';
        this.services.audio.play('highscore');
      }
    }

    // ── Death by fall / pit ──
    if (this.mario.phase === 'dead') {
      this.phase = { kind: 'dying', remainingMs: DEATH_MS };
      this.overlay = 'none';
    }
  }

  private tickDying(dt: number): void {
    const remaining = (this.phase as Extract<TopPhase, { kind: 'dying' }>).remainingMs - dt;
    // Keep ticking Mario death animation
    tickMario(this.mario, dt, { axis: { x: 0, y: 0 }, pressed: new Set(), held: new Set() }, this.grid);
    if (remaining <= 0 || this.mario.phase === 'dead') {
      this.phase = { kind: 'dead' };
    } else {
      this.phase = { kind: 'dying', remainingMs: remaining };
    }
  }

  private tickDead(): void {
    this.lives -= 1;
    if (this.lives <= 0) {
      this.phase = { kind: 'over', remainingMs: GAMEOVER_HOLD_MS };
      this.overlay = 'gameOver';
    } else {
      this.phase = { kind: 'respawnReady', remainingMs: RESPAWN_READY_MS };
      this.overlay = 'ready';
      this.resetMario();
    }
  }

  private tickRespawnReady(dt: number): void {
    const remaining = (this.phase as Extract<TopPhase, { kind: 'respawnReady' }>).remainingMs - dt;
    if (remaining <= 0) {
      this.phase = { kind: 'playing' };
      this.overlay = 'none';
    } else {
      this.phase = { kind: 'respawnReady', remainingMs: remaining };
    }
  }

  private tickStageClear(dt: number): void {
    const remaining = (this.phase as Extract<TopPhase, { kind: 'stageClear' }>).remainingMs - dt;
    this.flashWhite = remaining > 500;
    if (remaining <= 0) {
      this.stageNum += 1;
      this.level += 1;
      this.startStage();
    } else {
      this.phase = { kind: 'stageClear', remainingMs: remaining };
    }
  }

  private tickOver(dt: number): void {
    const remaining = (this.phase as Extract<TopPhase, { kind: 'over' }>).remainingMs - dt;
    if (remaining <= 0) {
      this.services.exit('gameover', this.score);
    } else {
      this.phase = { kind: 'over', remainingMs: remaining };
    }
  }

  private resetMario(): void {
    this.mario = createMario(this.stage.marioSpawn.x, this.stage.marioSpawn.y);
    this.barrels = [];
    this.fireballs = [];
  }

  private startStage(): void {
    this.stage = getStage(this.stageNum);
    this.grid = copyGrid(this.stage.grid);
    this.mario = createMario(this.stage.marioSpawn.x, this.stage.marioSpawn.y);
    this.dk = createDK(this.stage, this.level);
    this.barrels = [];
    this.fireballs = [];
    this.oilDrums = createOilDrums(this.grid);
    this.scanHammers();
    this.phase = { kind: 'ready', remainingMs: READY_MS };
    this.overlay = 'ready';
    this.flashWhite = false;
  }

  private removeHammerPickup(tx: number, ty: number): void {
    this.hammerPickups = this.hammerPickups.filter(h => h.tx !== tx || h.ty !== ty);
  }

  render(ctx: CanvasRenderingContext2D): void {
    const cw = this.host.canvas.width;
    const ch = this.host.canvas.height;
    ctx.save();
    fitToCanvas(ctx, cw, ch);

    const paulineFrame: Scene['paulineFrame'] =
      Math.floor(this.animAccum / 2000) % 2 === 0 ? 'normal' : 'help';

    const scene: Scene = {
      stage: this.stage,
      stageNum: this.stageNum,
      marioX: this.mario.x,
      marioY: this.mario.y,
      marioDir: this.mario.dir,
      marioFrame: this.mario.animFrame,
      marioPhase: this.mario.phase,
      marioVisible: this.mario.phase !== 'dead',
      dkFrame: this.dk.frame,
      dkX: this.dk.x,
      dkY: this.dk.y,
      barrels: this.barrels.map(b => ({
        x: b.x, y: b.y, frame: b.frame, kind: b.kind,
      })),
      fireballs: this.fireballs.map(f => ({
        x: f.x, y: f.y, frame: f.frame,
      })),
      hammerPickups: this.hammerPickups,
      hammerActive: this.mario.hammerTimer > 0,
      paulineVisible: true,
      paulineFrame,
      oilFireFrame: Math.floor(this.animAccum / 200) % 2,
      score: this.score,
      highScore: Math.max(this.score, this.highScore),
      level: this.level,
      lives: this.lives,
      bonusItems: this.bonusItems,
      overlay: this.overlay,
      overlayBlink: this.overlayBlink,
      flashWhite: this.flashWhite,
    };

    drawScene(ctx, scene);
    ctx.restore();
  }

  // Test-only introspection
  __debug() {
    return {
      phase: this.phase.kind,
      mario: {
        x: this.mario.x,
        y: this.mario.y,
        phase: this.mario.phase,
        hammerTimer: this.mario.hammerTimer,
      },
      score: this.score,
      lives: this.lives,
      level: this.level,
      barrelCount: this.barrels.length,
      fireballCount: this.fireballs.length,
      hammerPickupCount: this.hammerPickups.length,
    };
  }

  // Test-only: force a barrel spawn
  __spawnBarrel(x: number, y: number): void {
    this.barrels.push(spawnBarrel(x, y, 'normal', 'left'));
  }

  // Test-only: move Mario to a position
  __setMarioPos(x: number, y: number): void {
    this.mario.x = x;
    this.mario.y = y;
  }

  // Test-only: force game over path
  __setLives(n: number): void {
    this.lives = n;
  }
}

const donkeykong: GameModule = {
  meta: { id: 'donkeykong', title: 'DONKEY KONG' },
  mount(host: GameHost, services: Services): GameInstance {
    return new DonkeyKongInstance(host, services);
  },
  attract(canvas: HTMLCanvasElement) {
    return makeAttract(canvas);
  },
};

export default donkeykong;
