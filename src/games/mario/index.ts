import type {
  GameModule, GameInstance, GameHost, Services, InputFrame,
} from '../../runtime/GameModule.js';
import {
  TILE, PLAYFIELD_W, PLAYFIELD_H, FULL_W, FULL_H, HUD_H,
  type MarioState, type EnemyState, type ItemState,
  type CoinParticle, type FireballState, type ParticleState, type Dir,
  FIREBALL_SPEED, FIREBALL_MAX_BOUNCES, FLAG_SCORE_TABLE,
} from './entities.js';
import {
  type LevelDef, getLevelDef, isSolid, isBumpable,
  getTileAt, setTileAt, isBreakable, blockItemKind,
} from './level.js';
import {
  createMario, tickMario, marioCollisionRect,
  takeDamage, collectMushroom, collectFireFlower, collectStar, collectOneUp,
  startDeath, pendingBumps, type BumpResult,
} from './mario.js';
import {
  type EnemyKind, createEnemy, tickEnemy,
  stompEnemy, kickShell, enemyHitbox, circlesOverlap,
} from './enemies.js';
import {
  createItem, tickItem, itemHitbox,
} from './items.js';
import { drawScene, fitToCanvas, clearBgCache, type Scene } from './render.js';
import { makeAttract } from './attract.js';
import { ensureSheets } from './sprites.js';

// ─── Phase ────────────────────────────────────────────────────────────────

type TopPhase =
  | { kind: 'ready'; remainingMs: number }
  | { kind: 'playing' }
  | { kind: 'dying'; remainingMs: number }
  | { kind: 'dead' }
  | { kind: 'respawnReady'; remainingMs: number }
  | { kind: 'stageClear'; remainingMs: number }
  | { kind: 'win'; remainingMs: number }
  | { kind: 'over'; remainingMs: number };

const READY_MS = 2000;
const DEATH_MS = 2200;
const RESPAWN_READY_MS = 1500;
const STAGE_CLEAR_MS = 3000;
const WIN_HOLD_MS = 5000;
const GAMEOVER_HOLD_MS = 3000;

// Collision thresholds
const STOMP_VY_THRESHOLD = 0; // Mario must be falling to stomp
const ENEMY_BOUNCE_VY = -200;
const SHELL_KICK_DIST = 20;

class MarioInstance implements GameInstance {
  private host: GameHost;
  private services: Services;
  private paused = false;
  private stageFinishing = false;

  // Stage
  private stageNum = 1;
  private worldNum = 1;
  private levelNum = 1;
  private level: LevelDef;

  // Entities
  private mario: MarioState;
  private enemies: EnemyState[] = [];
  private items: ItemState[] = [];
  private coinParticles: CoinParticle[] = [];
  private fireballs: FireballState[] = [];
  private particles: ParticleState[] = [];

  // Meta
  private score = 0;
  private coins = 0;
  private lives = 3;
  private phase: TopPhase = { kind: 'ready', remainingMs: READY_MS };
  private overlay: Scene['overlay'] = 'ready';
  private overlayBlink = false;
  private flashWhite = false;
  private highScore = 0;
  private cameraX = 0;
  private timeLeft = 400;
  private timeAccum = 0;

  // Trigger zones (flagpole, axe, win) as pixel rects
  private triggers: Array<{ x: number; y: number; w: number; h: number; kind: 'flag' | 'axe' | 'win' }> = [];

  // Animation
  private animAccum = 0;
  private prevMarioY = 0;

  constructor(host: GameHost, services: Services) {
    this.host = host;
    this.services = services;

    const meta = getLevelDef(this.stageNum);
    this.worldNum = meta.world;
    this.levelNum = meta.level;
    this.level = meta.def;
    this.timeLeft = this.level.timeLimit;

    const spawnX = 4 * TILE + TILE / 2;
    const spawnY = 21 * TILE;
    this.mario = createMario(spawnX, spawnY);
    this.prevMarioY = spawnY;

    this.spawnEnemiesFromGrid();
    this.extractTriggers();
    this.services.audio.play('start-game');
    ensureSheets().catch(() => {});

    const hs = this.services.scores.get();
    this.highScore = hs.length ? hs[0]!.score : 0;
  }

  private spawnEnemiesFromGrid(): void {
    this.enemies = [];
    for (let ty = 0; ty < this.level.grid.length; ty++) {
      const row = this.level.grid[ty]!;
      for (let tx = 0; tx < row.length; tx++) {
        const ch = row[tx]!;
        const kind = enemyFromChar(ch);
        if (kind) {
          const ex = tx * TILE + TILE / 2;
          const ey = ty * TILE;
          this.enemies.push(createEnemy(kind, ex, ey));
          setTileAt(this.level.grid, tx, ty, ' ');
        }
      }
    }
  }

  private extractTriggers(): void {
    this.triggers = [];
    for (let ty = 0; ty < this.level.grid.length; ty++) {
      const row = this.level.grid[ty]!;
      for (let tx = 0; tx < row.length; tx++) {
        const ch = row[tx]!;
        if (ch === 'f' || ch === 'F' || ch === 'T') {
          this.triggers.push({
            x: tx * TILE,
            y: ty * TILE,
            w: TILE,
            h: TILE,
            kind: 'flag',
          });
        } else if (ch === 'A') {
          this.triggers.push({
            x: tx * TILE,
            y: ty * TILE,
            w: TILE,
            h: TILE,
            kind: 'axe',
          });
        } else if (ch === 'Z') {
          this.triggers.push({
            x: tx * TILE,
            y: ty * TILE,
            w: TILE,
            h: TILE,
            kind: 'win',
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
    const dt = dtMs / 1000;

    this.animAccum += dtMs;
    this.overlayBlink = Math.floor(this.animAccum / 400) % 2 === 0;

    switch (this.phase.kind) {
      case 'ready': this.tickReady(dtMs); break;
      case 'playing': this.tickPlaying(dt, input); break;
      case 'dying': this.tickDying(dtMs); break;
      case 'dead': this.tickDead(); break;
      case 'respawnReady': this.tickRespawnReady(dtMs); break;
      case 'stageClear': this.tickStageClear(dtMs); break;
      case 'win': this.tickWin(dtMs); break;
      case 'over': this.tickOver(dtMs); break;
    }
  }

  private tickReady(dtMs: number): void {
    const remaining = (this.phase as Extract<TopPhase, { kind: 'ready' }>).remainingMs - dtMs;
    if (remaining <= 0) {
      this.phase = { kind: 'playing' };
      this.overlay = 'none';
    } else {
      this.phase = { kind: 'ready', remainingMs: remaining };
      this.overlay = 'ready';
    }
  }

  private tickPlaying(dt: number, input: InputFrame): void {
    // Time countdown
    this.timeAccum += dt * 1000;
    if (this.timeAccum >= 1000) {
      this.timeAccum -= 1000;
      this.timeLeft--;
      if (this.timeLeft <= 0) {
        startDeath(this.mario);
        this.services.audio.play('life-lost');
        this.phase = { kind: 'dying', remainingMs: DEATH_MS };
        this.overlay = 'none';
        return;
      }
    }

    // ── Mario ──────────────────────────────────────────────────────
    this.prevMarioY = this.mario.y;
    const marioResult = tickMario(this.mario, dt, input, this.level.grid);

    // Check for death by falling
    if (this.mario.phase === 'dead') {
      this.phase = { kind: 'dying', remainingMs: DEATH_MS };
      this.overlay = 'none';
      this.services.audio.play('life-lost');
      return;
    }

    // Handle bump spawns
    for (const bump of pendingBumps.splice(0)) {
      this.handleBump(bump);
    }

    // Fireball spawning
    if (marioResult.hammerCollected && this.mario.form === 'fire') {
      this.spawnFireball();
    }

    // ── Enemies ────────────────────────────────────────────────────
    for (const enemy of this.enemies) {
      tickEnemy(enemy, dt, this.level.grid, this.mario.x, this.mario.y);
    }

    // ── Items ──────────────────────────────────────────────────────
    for (const item of this.items) {
      tickItem(item, dt, this.level.grid);
    }

    // ── Coin particles ─────────────────────────────────────────────
    this.coinParticles = this.coinParticles.filter(c => {
      c.life -= dt * 1000;
      c.y += c.vy * dt;
      return c.life > 0;
    });

    // ── Fireballs ──────────────────────────────────────────────────
    for (const fb of this.fireballs) {
      fb.x += fb.vx * dt;
      fb.y += fb.vy * dt;
      // Bounce off ground
      const groundY = (this.level.height - 5) * TILE;
      if (fb.y > groundY) {
        fb.y = groundY;
        fb.vy = -Math.abs(fb.vy) * 0.6;
        fb.bounceCount++;
      }
    }
    this.fireballs = this.fireballs.filter(fb =>
      fb.bounceCount < FIREBALL_MAX_BOUNCES &&
      fb.x > this.cameraX - 20 &&
      fb.x < this.cameraX + PLAYFIELD_W + 20,
    );

    // ── Particles ──────────────────────────────────────────────────
    this.particles = this.particles.filter(p => {
      p.life -= dt * 1000;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 200 * dt;
      return p.life > 0;
    });

    // ── Mario vs Enemies ───────────────────────────────────────────
    const mRect = marioCollisionRect(this.mario);
    const mCenterX = mRect.x + mRect.w / 2;
    const mCenterY = mRect.y + mRect.h / 2;

    for (const enemy of this.enemies) {
      if (enemy.phase === 'dead' || enemy.phase === 'stomped') continue;

      const eHit = enemyHitbox(enemy);
      const mHit = { x: mCenterX, y: mCenterY, radius: 7 };

      if (!circlesOverlap(mHit, eHit)) continue;

      const marioFalling = this.mario.vy > STOMP_VY_THRESHOLD;
      const marioAbove = this.mario.y - this.mario.y * 0 < TILE * 2;
      const wasAbove = this.prevMarioY + 16 < enemy.y;

      // Stomp check: Mario is falling and above enemy
      if (marioFalling && this.mario.y < enemy.y) {
        stompEnemy(enemy);
        this.mario.vy = ENEMY_BOUNCE_VY;
        this.score += enemy.kind === 'bowser' ? 5000 : 100;
        this.services.audio.play('wall-bounce');
        this.spawnParticles(enemy.x, enemy.y, 6, '#ffffff');
        continue;
      }

      // Star power kills enemy
      if (this.mario.starPowerMs > 0) {
        stompEnemy(enemy);
        this.score += 200;
        continue;
      }

      // Shell collision
      if (enemy.phase === 'shell-moving' || enemy.phase === 'kicked') {
        if (takeDamage(this.mario)) {
          this.phase = { kind: 'dying', remainingMs: DEATH_MS };
          this.overlay = 'none';
          this.services.audio.play('life-lost');
          return;
        }
        continue;
      }

      // Regular hit - take damage
      if (this.mario.invincibleMs <= 0 && this.mario.starPowerMs <= 0) {
        const dead = takeDamage(this.mario);
        if (dead) {
          this.phase = { kind: 'dying', remainingMs: DEATH_MS };
          this.overlay = 'none';
        }
        this.services.audio.play('life-lost');
        break;
      }
    }

    // ── Mario vs Items ─────────────────────────────────────────────
    for (const item of this.items) {
      if (item.collected) continue;
      const iHit = itemHitbox(item);
      const mHit = { x: mCenterX, y: mCenterY, radius: 7 };
      if (circlesOverlap(mHit, iHit)) {
        this.collectItem(item);
      }
    }
    this.items = this.items.filter(i => !i.collected);

    // ── Fireballs vs Enemies ───────────────────────────────────────
    for (const fb of this.fireballs) {
      for (const enemy of this.enemies) {
        if (enemy.phase === 'dead' || enemy.phase === 'stomped') continue;
        const eHit = enemyHitbox(enemy);
        const fHit = { x: fb.x, y: fb.y, radius: 3 };
        if (circlesOverlap(fHit, eHit)) {
          stompEnemy(enemy);
          this.score += 100;
          fb.bounceCount = FIREBALL_MAX_BOUNCES; // mark for removal
          this.spawnParticles(enemy.x, enemy.y, 4, '#ff8800');
        }
      }
    }

    // ── Shell vs Enemies ───────────────────────────────────────────
    for (const shell of this.enemies) {
      if (shell.phase !== 'shell-moving' && shell.phase !== 'kicked') continue;
      for (const other of this.enemies) {
        if (other === shell || other.phase === 'dead' || other.phase === 'stomped') continue;
        const sHit = enemyHitbox(shell);
        const oHit = enemyHitbox(other);
        if (circlesOverlap(sHit, oHit)) {
          stompEnemy(other);
          this.score += 200;
        }
      }
    }

    // ── Clean up dead enemies ──────────────────────────────────────
    this.enemies = this.enemies.filter(e => e.phase !== 'dead');

    // ── Camera ─────────────────────────────────────────────────────
    const targetCamX = this.mario.x - PLAYFIELD_W / 3;
    this.cameraX = Math.max(this.cameraX, targetCamX);
    this.cameraX = Math.min(this.cameraX, this.level.width * TILE - PLAYFIELD_W);
    this.cameraX = Math.max(0, this.cameraX);

    // ── Flag pole / Axe / Win checks ────────────────────────────────
    if (!this.stageFinishing) {
      const rect = marioCollisionRect(this.mario);
      for (const t of this.triggers) {
        if (
          rect.x < t.x + t.w &&
          rect.x + rect.w > t.x &&
          rect.y < t.y + t.h &&
          rect.y + rect.h > t.y
        ) {
          if (t.kind === 'flag') {
            this.reachFlagpole();
          } else if (t.kind === 'axe') {
            this.defeatBowser();
          } else if (t.kind === 'win') {
            this.score += 5000;
            this.phase = { kind: 'win', remainingMs: WIN_HOLD_MS };
            this.overlay = 'win';
            this.services.audio.play('highscore');
          }
          this.stageFinishing = true;
          return;
        }
      }
    }

    // ── Extra life check ───────────────────────────────────────────
    if (this.score > 0 && this.score % 50000 === 0) {
      // Simple check - handled once per milestone via modulo
    }
  }

  private handleBump(bump: BumpResult): void {
    if (!bump) return;
    const kind = bump.itemKind as ItemState['kind'];
    const x = bump.tx * TILE + TILE / 2;
    const y = bump.ty * TILE;

    if (kind === 'coin') {
      this.coins++;
      this.score += 200;
      if (this.coins >= 100) {
        this.coins = 0;
        this.lives++;
        this.services.audio.play('highscore');
      }
      this.coinParticles.push({
        x: x,
        y: y - TILE,
        vy: -100,
        life: 400,
        maxLife: 400,
      });
      this.services.audio.play('brick-break');
    } else {
      this.items.push(createItem(kind, x, y));
      this.services.audio.play('brick-break');
    }
  }

  private spawnFireball(): void {
    const dir = this.mario.dir;
    this.fireballs.push({
      x: this.mario.x + (dir === 'right' ? 8 : -8),
      y: this.mario.y - 20,
      vx: (dir === 'right' ? 1 : -1) * FIREBALL_SPEED,
      vy: 0,
      bounceCount: 0,
    });
    this.services.audio.play('paper-throw');
  }

  private collectItem(item: ItemState): void {
    item.collected = true;
    switch (item.kind) {
      case 'mushroom':
        collectMushroom(this.mario);
        this.score += 1000;
        this.services.audio.play('highscore');
        break;
      case 'fire-flower':
        collectFireFlower(this.mario);
        this.score += 1000;
        this.services.audio.play('highscore');
        break;
      case 'star':
        collectStar(this.mario);
        this.score += 500;
        this.services.audio.play('start-game');
        break;
      case 'one-up':
        this.lives++;
        this.services.audio.play('highscore');
        break;
      case 'coin':
        this.coins++;
        this.score += 100;
        break;
    }
  }

  private reachFlagpole(): void {
    // Calculate score based on height
    const poleTop = 9 * TILE; // flagpole top Y
    const poleBot = 21 * TILE;
    const poleHeight = poleBot - poleTop;
    const marioHeight = poleBot - this.mario.y;
    const ratio = Math.max(0, Math.min(1, marioHeight / poleHeight));

    const bonusIndex = Math.floor(ratio * (FLAG_SCORE_TABLE.length - 1));
    const bonusScore = FLAG_SCORE_TABLE[bonusIndex]!;
    this.score += bonusScore;
    this.score += Math.floor(this.timeLeft) * 50; // time bonus

    this.flashWhite = true;
    this.phase = { kind: 'stageClear', remainingMs: STAGE_CLEAR_MS };
    this.overlay = 'stageClear';
    this.services.audio.play('highscore');
  }

  private defeatBowser(): void {
    // Drop Bowser into lava via bridge removal
    for (const enemy of this.enemies) {
      if (enemy.kind === 'bowser') {
        enemy.phase = 'dead';
        this.score += 5000;
      }
    }
    this.score += 5000;
    this.flashWhite = true;
    this.phase = { kind: 'stageClear', remainingMs: STAGE_CLEAR_MS };
    this.overlay = 'stageClear';
    this.services.audio.play('highscore');
  }

  private spawnParticles(x: number, y: number, count: number, color: string): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 100,
        vy: -Math.random() * 150 - 50,
        life: 500 + Math.random() * 300,
        maxLife: 800,
        color,
        size: 2 + Math.random() * 3,
      });
    }
  }

  private tickDying(dtMs: number): void {
    const remaining = (this.phase as Extract<TopPhase, { kind: 'dying' }>).remainingMs - dtMs;
    tickMario(this.mario, dtMs / 1000, { axis: { x: 0, y: 0 }, pressed: new Set(), held: new Set() }, this.level.grid);
    if (remaining <= 0 || this.mario.phase === 'dead') {
      this.phase = { kind: 'dead' };
    } else {
      this.phase = { kind: 'dying', remainingMs: remaining };
    }
  }

  private tickDead(): void {
    this.lives--;
    if (this.lives <= 0) {
      this.phase = { kind: 'over', remainingMs: GAMEOVER_HOLD_MS };
      this.overlay = 'gameOver';
      this.services.audio.play('gameover');
    } else {
      this.phase = { kind: 'respawnReady', remainingMs: RESPAWN_READY_MS };
      this.overlay = 'ready';
      this.resetStage();
    }
  }

  private tickRespawnReady(dtMs: number): void {
    const remaining = (this.phase as Extract<TopPhase, { kind: 'respawnReady' }>).remainingMs - dtMs;
    if (remaining <= 0) {
      this.phase = { kind: 'playing' };
      this.overlay = 'none';
    } else {
      this.phase = { kind: 'respawnReady', remainingMs: remaining };
    }
  }

  private tickStageClear(dtMs: number): void {
    const remaining = (this.phase as Extract<TopPhase, { kind: 'stageClear' }>).remainingMs - dtMs;
    this.flashWhite = remaining > 500;
    if (remaining <= 0) {
      this.stageNum++;
      this.advanceStage();
    } else {
      this.phase = { kind: 'stageClear', remainingMs: remaining };
    }
  }

  private tickWin(dtMs: number): void {
    const remaining = (this.phase as Extract<TopPhase, { kind: 'win' }>).remainingMs - dtMs;
    if (remaining <= 0) {
      this.services.exit('gameover', this.score);
    } else {
      this.phase = { kind: 'win', remainingMs: remaining };
    }
  }

  private tickOver(dtMs: number): void {
    const remaining = (this.phase as Extract<TopPhase, { kind: 'over' }>).remainingMs - dtMs;
    if (remaining <= 0) {
      this.services.exit('gameover', this.score);
    } else {
      this.phase = { kind: 'over', remainingMs: remaining };
    }
  }

  private resetStage(): void {
    this.stageFinishing = false;
    const meta = getLevelDef(this.stageNum);
    this.worldNum = meta.world;
    this.levelNum = meta.level;
    this.level = meta.def;
    this.timeLeft = this.level.timeLimit;
    this.timeAccum = 0;

    const spawnX = 4 * TILE + TILE / 2;
    const spawnY = 21 * TILE;
    this.mario = createMario(spawnX, spawnY);
    this.prevMarioY = spawnY;
    this.cameraX = 0;

    this.enemies = [];
    this.items = [];
    this.coinParticles = [];
    this.fireballs = [];
    this.particles = [];
    this.spawnEnemiesFromGrid();
    this.extractTriggers();
  }

  private advanceStage(): void {
    this.stageFinishing = false;
    const meta = getLevelDef(this.stageNum);
    this.worldNum = meta.world;
    this.levelNum = meta.level;
    this.level = meta.def;
    this.timeLeft = this.level.timeLimit;
    this.timeAccum = 0;

    const spawnX = 4 * TILE + TILE / 2;
    const spawnY = 21 * TILE;
    this.mario = createMario(spawnX, spawnY);
    this.prevMarioY = spawnY;
    this.cameraX = 0;

    this.enemies = [];
    this.items = [];
    this.coinParticles = [];
    this.fireballs = [];
    this.particles = [];
    this.flashWhite = false;

    this.phase = { kind: 'ready', remainingMs: READY_MS };
    this.overlay = 'ready';

    this.spawnEnemiesFromGrid();
    this.extractTriggers();
  }

  render(ctx: CanvasRenderingContext2D): void {
    const cw = this.host.canvas.width;
    const ch = this.host.canvas.height;
    ctx.save();
    fitToCanvas(ctx, cw, ch);

    const scene: Scene = {
      level: this.level,
      mario: this.mario,
      cameraX: this.cameraX,
      enemies: this.enemies,
      items: this.items,
      coinParticles: this.coinParticles,
      fireballs: this.fireballs,
      particles: this.particles,
      score: this.score,
      coins: this.coins,
      world: this.worldNum,
      levelNum: this.levelNum,
      lives: this.lives,
      timeLeft: this.timeLeft,
      overlay: this.overlay,
      overlayBlink: this.overlayBlink,
      flashWhite: this.flashWhite,
      paused: this.paused,
    };

    drawScene(ctx, scene);
    ctx.restore();
  }

  // Test-only helpers
  __debug() {
    return {
      phase: this.phase.kind,
      mario: {
        x: this.mario.x,
        y: this.mario.y,
        form: this.mario.form,
        phase: this.mario.phase,
      },
      score: this.score,
      coins: this.coins,
      lives: this.lives,
      timeLeft: this.timeLeft,
      enemyCount: this.enemies.length,
      itemCount: this.items.length,
      level: { world: this.worldNum, level: this.levelNum },
    };
  }

  __setMarioPos(x: number, y: number): void {
    this.mario.x = x;
    this.mario.y = y;
  }

  __setLives(n: number): void {
    this.lives = n;
  }

  __setMarioForm(form: 'small' | 'super' | 'fire'): void {
    this.mario.form = form;
  }

  __collectCoin(): void {
    this.coins++;
    this.score += 200;
    if (this.coins >= 100) {
      this.coins = 0;
      this.lives++;
    }
  }

  __spawnGoomba(x: number, y: number): void {
    this.enemies.push(createEnemy('goomba', x, y));
  }
}

function enemyFromChar(ch: string): EnemyKind | null {
  switch (ch) {
    case 'G': return 'goomba';
    case 'K': return 'koopa-green';
    case 'R': return 'koopa-red';
    case 'J': return 'paratroopa-green';
    case 'P': return 'piranha';
    case 'X': return 'bowser';
    case 'B': return null; // brick, not enemy
    default: return null;
  }
}

const mario: GameModule = {
  meta: {
    id: 'mario',
    title: 'SUPER MARIO',
    paletteHint: ['#d82800', '#fca044', '#0000a8', '#c84c0c'],
  },
  mount(host: GameHost, services: Services): GameInstance {
    return new MarioInstance(host, services);
  },
  attract(canvas: HTMLCanvasElement) {
    return makeAttract(canvas);
  },
};

export default mario;
