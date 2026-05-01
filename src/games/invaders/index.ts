import type {
  GameModule, GameInstance, GameHost as GameHostInfo, Services, InputFrame,
} from '../../runtime/GameModule.js';
import {
  VIEW_W,
  PLAY_BOTTOM,
  ROWS, COLS,
  ALIEN_W, ALIEN_H,
  ALIEN_STRIDE_X, ALIEN_STRIDE_Y,
  SHIP_W, SHIP_H, SHIP_Y, SHIP_SPEED, SHIP_X_MIN, SHIP_X_MAX,
  PLAYER_BULLET_W, PLAYER_BULLET_H, PLAYER_BULLET_SPEED,
  ALIEN_BULLET_W, ALIEN_BULLET_H, ALIEN_BULLET_SPEED, MAX_ALIEN_BULLETS,
  STEP_X, STEP_DROP,
  SHOOT_BASE_CHANCE, SHOOT_WAVE_BONUS,
  LIVES_START, RESPAWN_MS, HIT_FLASH_MS, WAVE_CLEAR_MS, GAMEOVER_HOLD_MS,
  ROW_SCORE,
  alienX, alienY, makeAliens, makeFormation,
  rectsOverlap, stepIntervalMs,
  type Alien, type Bullet, type Formation,
} from './entities.js';
import { drawScene, fitToCanvas, type Scene } from './render.js';
import { makeAttract } from './attract.js';

type Phase =
  | { kind: 'playing' }
  | { kind: 'respawning'; remainingMs: number }
  | { kind: 'waveClear'; remainingMs: number }
  | { kind: 'over'; remainingMs: number };

class InvadersInstance implements GameInstance {
  private formation: Formation = makeFormation();
  private aliens: Alien[] = makeAliens();
  private shipX = (VIEW_W - SHIP_W) / 2;
  private playerBullet: Bullet | null = null;
  private alienBullets: Bullet[] = [];
  private score = 0;
  private lives = LIVES_START;
  private wave = 1;
  private stepAccum = 0;
  private hitFlashMs = 0;
  private phase: Phase = { kind: 'playing' };
  private paused = false;
  private rng: () => number;

  constructor(private host: GameHostInfo, private services: Services, rng: () => number = Math.random) {
    this.rng = rng;
    this.services.audio.play('start-game');
  }

  pause(): void { this.paused = true; }
  resume(): void { this.paused = false; }
  teardown(): void { /* nothing to release */ }

  private aliveCount(): number {
    let n = 0;
    for (const a of this.aliens) if (a.alive) n += 1;
    return n;
  }

  /** Collapse formation x range to alive aliens for edge-detection. */
  private aliveBounds(): { minX: number; maxX: number; maxY: number } | null {
    let minCol = COLS, maxCol = -1, maxRow = -1;
    for (const a of this.aliens) {
      if (!a.alive) continue;
      if (a.col < minCol) minCol = a.col;
      if (a.col > maxCol) maxCol = a.col;
      if (a.row > maxRow) maxRow = a.row;
    }
    if (maxCol < 0) return null;
    return {
      minX: this.formation.x + minCol * ALIEN_STRIDE_X,
      maxX: this.formation.x + maxCol * ALIEN_STRIDE_X + ALIEN_W,
      maxY: this.formation.y + maxRow * ALIEN_STRIDE_Y + ALIEN_H,
    };
  }

  private handleInput(input: InputFrame, dtSec: number): void {
    let dx = 0;
    if (Math.abs(input.axis.x) > 0.05) dx = input.axis.x;
    else if (input.held.has('left')) dx = -1;
    else if (input.held.has('right')) dx = +1;
    if (dx !== 0) {
      this.shipX = Math.max(SHIP_X_MIN, Math.min(SHIP_X_MAX, this.shipX + dx * SHIP_SPEED * dtSec));
    }
    if ((input.pressed.has('a') || input.pressed.has('b') || input.pressed.has('up'))
        && this.playerBullet === null
        && this.phase.kind === 'playing') {
      this.playerBullet = {
        x: this.shipX + SHIP_W / 2 - PLAYER_BULLET_W / 2,
        y: SHIP_Y - PLAYER_BULLET_H,
      };
      this.services.audio.play('paddle-bounce');
    }
  }

  private stepFormation(): void {
    const bounds = this.aliveBounds();
    if (!bounds) return;

    let dir = this.formation.dir;
    let willDrop = false;
    if (dir > 0 && bounds.maxX + STEP_X > VIEW_W - 2) {
      dir = -1;
      willDrop = true;
    } else if (dir < 0 && bounds.minX - STEP_X < 2) {
      dir = 1;
      willDrop = true;
    }

    if (willDrop) {
      this.formation = { x: this.formation.x, y: this.formation.y + STEP_DROP, dir };
    } else {
      this.formation = { x: this.formation.x + dir * STEP_X, y: this.formation.y, dir };
    }

    const refreshed = this.aliveBounds();
    if (refreshed && refreshed.maxY >= SHIP_Y) {
      this.endGame();
      return;
    }

    this.maybeAlienShoot();
    this.services.audio.play('wall-bounce');
  }

  private maybeAlienShoot(): void {
    const slots = MAX_ALIEN_BULLETS - this.alienBullets.length;
    if (slots <= 0) return;
    const chance = SHOOT_BASE_CHANCE + (this.wave - 1) * SHOOT_WAVE_BONUS;
    // bottom-most alien per column
    const bottomByCol = new Map<number, Alien>();
    for (const a of this.aliens) {
      if (!a.alive) continue;
      const cur = bottomByCol.get(a.col);
      if (!cur || a.row > cur.row) bottomByCol.set(a.col, a);
    }
    for (const a of bottomByCol.values()) {
      if (this.alienBullets.length >= MAX_ALIEN_BULLETS) break;
      if (this.rng() < chance) {
        const x = alienX(this.formation, a) + ALIEN_W / 2 - ALIEN_BULLET_W / 2;
        const y = alienY(this.formation, a) + ALIEN_H;
        this.alienBullets.push({ x, y });
      }
    }
  }

  private tickBullets(dtSec: number): void {
    if (this.playerBullet) {
      const next: Bullet = { x: this.playerBullet.x, y: this.playerBullet.y - PLAYER_BULLET_SPEED * dtSec };
      if (next.y + PLAYER_BULLET_H < 18) {
        this.playerBullet = null;
      } else {
        this.playerBullet = next;
        this.checkPlayerBulletHit();
      }
    }
    if (this.alienBullets.length > 0) {
      const surviving: Bullet[] = [];
      for (const b of this.alienBullets) {
        const ny = b.y + ALIEN_BULLET_SPEED * dtSec;
        if (ny > PLAY_BOTTOM) continue;
        surviving.push({ x: b.x, y: ny });
      }
      this.alienBullets = surviving;
      this.checkAlienBulletHit();
    }
  }

  private checkPlayerBulletHit(): void {
    const b = this.playerBullet;
    if (!b) return;
    for (const a of this.aliens) {
      if (!a.alive) continue;
      const ax = alienX(this.formation, a);
      const ay = alienY(this.formation, a);
      if (rectsOverlap(b.x, b.y, PLAYER_BULLET_W, PLAYER_BULLET_H, ax, ay, ALIEN_W, ALIEN_H)) {
        a.alive = false;
        this.playerBullet = null;
        this.score += ROW_SCORE[a.row] ?? 10;
        this.services.audio.play('brick-break');
        if (this.aliveCount() === 0) {
          this.phase = { kind: 'waveClear', remainingMs: WAVE_CLEAR_MS };
          this.services.audio.play('tetris-clear');
        }
        return;
      }
    }
  }

  private checkAlienBulletHit(): void {
    if (this.phase.kind !== 'playing') return;
    for (let i = 0; i < this.alienBullets.length; i++) {
      const b = this.alienBullets[i]!;
      if (rectsOverlap(b.x, b.y, ALIEN_BULLET_W, ALIEN_BULLET_H, this.shipX, SHIP_Y, SHIP_W, SHIP_H)) {
        this.alienBullets.splice(i, 1);
        this.loseLife();
        return;
      }
    }
  }

  private loseLife(): void {
    this.lives -= 1;
    this.hitFlashMs = HIT_FLASH_MS;
    this.services.audio.play('life-lost');
    this.services.vibrate?.([60]);
    if (this.lives <= 0) {
      this.endGame();
      return;
    }
    this.phase = { kind: 'respawning', remainingMs: RESPAWN_MS };
    this.alienBullets = [];
    this.playerBullet = null;
  }

  private endGame(): void {
    this.phase = { kind: 'over', remainingMs: GAMEOVER_HOLD_MS };
    this.services.audio.play('gameover');
  }

  private nextWave(): void {
    this.wave += 1;
    this.aliens = makeAliens();
    this.formation = makeFormation();
    this.alienBullets = [];
    this.playerBullet = null;
    this.stepAccum = 0;
    this.phase = { kind: 'playing' };
  }

  tick(dtMs: number, input: InputFrame): void {
    if (this.paused) return;
    const dtSec = dtMs / 1000;
    if (this.hitFlashMs > 0) this.hitFlashMs = Math.max(0, this.hitFlashMs - dtMs);

    if (this.phase.kind === 'over') {
      const remaining = this.phase.remainingMs - dtMs;
      if (remaining <= 0) {
        this.services.exit('gameover', this.score);
        return;
      }
      this.phase = { kind: 'over', remainingMs: remaining };
      return;
    }

    if (this.phase.kind === 'waveClear') {
      const remaining = this.phase.remainingMs - dtMs;
      if (remaining <= 0) { this.nextWave(); return; }
      this.phase = { kind: 'waveClear', remainingMs: remaining };
      return;
    }

    if (this.phase.kind === 'respawning') {
      const remaining = this.phase.remainingMs - dtMs;
      // allow movement during respawn so the player can reposition
      this.handleInput({ ...input, pressed: new Set() }, dtSec);
      if (remaining <= 0) {
        this.phase = { kind: 'playing' };
        return;
      }
      this.phase = { kind: 'respawning', remainingMs: remaining };
      return;
    }

    this.handleInput(input, dtSec);

    const interval = stepIntervalMs(this.aliveCount(), this.wave);
    this.stepAccum += dtMs;
    while (this.stepAccum >= interval && this.phase.kind === 'playing') {
      this.stepAccum -= interval;
      this.stepFormation();
    }

    this.tickBullets(dtSec);
  }

  render(ctx: CanvasRenderingContext2D): void {
    const cw = this.host.canvas.width;
    const ch = this.host.canvas.height;
    ctx.save();
    fitToCanvas(ctx, cw, ch);

    const shipVisible = this.phase.kind === 'playing'
      || (this.phase.kind === 'respawning' && Math.floor(this.phase.remainingMs / 100) % 2 === 0);

    const scene: Scene = {
      formation: this.formation,
      aliens: this.aliens,
      shipX: this.shipX,
      shipVisible,
      playerBullet: this.playerBullet,
      alienBullets: this.alienBullets,
      score: this.score,
      lives: Math.max(0, this.lives),
      wave: this.wave,
      hitFlashOn: this.hitFlashMs > 0,
      waveClearOn: this.phase.kind === 'waveClear',
      gameOver: this.phase.kind === 'over',
    };
    drawScene(ctx, scene);
    ctx.restore();

    if (this.paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, cw, ch);
      ctx.fillStyle = '#00f0ff';
      ctx.font = '14px "Press Start 2P", monospace';
      ctx.fillText('PAUSED', cw / 2 - 36, ch / 2);
    }
  }
}

const invaders: GameModule = {
  meta: { id: 'invaders', title: 'INVADERS', paletteHint: ['#00ff66', '#ff2bd6', '#ffe600'] },
  mount(host, services) {
    return new InvadersInstance(host, services);
  },
  attract(canvas) {
    return makeAttract(canvas);
  },
};

export default invaders;
