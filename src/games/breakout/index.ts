import type {
  GameModule, GameInstance, GameHost as GameHostInfo, Services, InputFrame,
} from '../../runtime/GameModule.js';
import type { Ball, Paddle, Brick, Bounds } from './entities.js';
import { reflectBallOnWalls, reflectBallOnPaddle, reflectBallOnBrick } from './physics.js';
import { buildBricks, isClear } from './level.js';
import { ParticleField, ScreenShake } from './particles.js';
import { makeAttract } from './attract.js';

const PLAYFIELD: Bounds = { width: 320, height: 240 };
const PADDLE_SPEED = 0.18;       // px/ms
const BALL_BASE_SPEED = 0.15;    // px/ms
const SPEEDUP_PER_LEVEL = 1.05;
const FLASH_DURATION_MS = 700;

type Phase = 'attached' | 'live' | 'levelClear' | 'lifeLost' | 'over';

class BreakoutInstance implements GameInstance {
  private paddle: Paddle = { x: 0, y: 0, w: 48, h: 6 };
  private ball: Ball = { x: 0, y: 0, vx: 0, vy: 0, r: 2 };
  private bricks: Brick[] = [];
  private particles = new ParticleField();
  private shake = new ScreenShake();
  private score = 0;
  private lives = 3;
  private level = 1;
  private phase: Phase = 'attached';
  private flashTimer = 0;
  private paused = false;

  constructor(private host: GameHostInfo, private services: Services) {
    this.resetForLevel(1);
  }

  private resetForLevel(level: number): void {
    this.level = level;
    this.bricks = buildBricks(PLAYFIELD);
    this.paddle = { x: PLAYFIELD.width / 2 - 24, y: PLAYFIELD.height - 18, w: 48, h: 6 };
    this.attachBall();
  }

  private attachBall(): void {
    this.ball = { x: this.paddle.x + this.paddle.w / 2, y: this.paddle.y - 4, vx: 0, vy: 0, r: 2 };
    this.phase = 'attached';
  }

  pause(): void { this.paused = true; }
  resume(): void { this.paused = false; }
  teardown(): void { this.particles.clear(); }

  tick(dtMs: number, input: InputFrame): void {
    if (this.paused || this.phase === 'over') return;

    // paddle motion
    const ax = input.axis.x;
    this.paddle.x += ax * PADDLE_SPEED * dtMs;
    if (this.paddle.x < 0) this.paddle.x = 0;
    if (this.paddle.x + this.paddle.w > PLAYFIELD.width) this.paddle.x = PLAYFIELD.width - this.paddle.w;

    if (this.phase === 'attached') {
      this.ball.x = this.paddle.x + this.paddle.w / 2;
      this.ball.y = this.paddle.y - this.ball.r;
      if (input.pressed.has('a')) {
        const speed = BALL_BASE_SPEED * Math.pow(SPEEDUP_PER_LEVEL, this.level - 1);
        const angle = (Math.random() - 0.5) * (Math.PI / 1.5);
        this.ball.vx = Math.sin(angle) * speed;
        this.ball.vy = -Math.abs(Math.cos(angle) * speed);
        this.phase = 'live';
        this.services.audio.play('start-game');
      }
      this.particles.tick(dtMs);
      this.shake.tick(dtMs);
      return;
    }

    if (this.phase === 'levelClear') {
      this.flashTimer -= dtMs;
      if (this.flashTimer <= 0) {
        this.resetForLevel(this.level + 1);
      }
      this.particles.tick(dtMs);
      this.shake.tick(dtMs);
      return;
    }

    if (this.phase === 'lifeLost') {
      this.flashTimer -= dtMs;
      if (this.flashTimer <= 0) {
        this.attachBall();
      }
      this.particles.tick(dtMs);
      this.shake.tick(dtMs);
      return;
    }

    // live phase
    this.ball.x += this.ball.vx * dtMs;
    this.ball.y += this.ball.vy * dtMs;

    const beforeVx = this.ball.vx;
    const beforeVy = this.ball.vy;
    reflectBallOnWalls(this.ball, PLAYFIELD);
    if (this.ball.vx !== beforeVx || this.ball.vy !== beforeVy) {
      this.services.audio.play('wall-bounce');
    }

    if (reflectBallOnPaddle(this.ball, this.paddle)) {
      this.services.audio.play('paddle-bounce');
    }

    for (let i = this.bricks.length - 1; i >= 0; i--) {
      const br = this.bricks[i]!;
      if (reflectBallOnBrick(this.ball, br)) {
        this.score += br.points;
        this.particles.burst(br.x + br.w / 2, br.y + br.h / 2, br.color, 8);
        this.bricks.splice(i, 1);
        this.services.audio.play('brick-break');
        break;
      }
    }

    if (this.ball.y - this.ball.r > PLAYFIELD.height) {
      this.lives -= 1;
      this.shake.trigger(200, 4);
      this.services.audio.play('life-lost');
      if (this.lives <= 0) {
        this.phase = 'over';
        this.services.audio.play('gameover');
        this.services.exit('gameover', this.score);
        return;
      }
      this.phase = 'lifeLost';
      this.flashTimer = FLASH_DURATION_MS;
    }

    if (isClear(this.bricks)) {
      this.phase = 'levelClear';
      this.flashTimer = FLASH_DURATION_MS;
    }

    this.particles.tick(dtMs);
    this.shake.tick(dtMs);
  }

  render(ctx: CanvasRenderingContext2D): void {
    const cw = this.host.canvas.width;
    const ch = this.host.canvas.height;
    // Letterbox: fit PLAYFIELD into canvas preserving aspect.
    const scale = Math.min(cw / PLAYFIELD.width, ch / PLAYFIELD.height);
    const ox = (cw - PLAYFIELD.width * scale) / 2;
    const oy = (ch - PLAYFIELD.height * scale) / 2;

    ctx.save();
    ctx.fillStyle = '#0a0118';
    ctx.fillRect(0, 0, cw, ch);
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    this.shake.apply(ctx);

    // bricks
    for (const b of this.bricks) {
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, b.w, b.h);
    }

    // paddle
    ctx.fillStyle = '#50fa7b';
    ctx.fillRect(this.paddle.x, this.paddle.y, this.paddle.w, this.paddle.h);

    // ball
    ctx.fillStyle = '#fff';
    ctx.fillRect(this.ball.x - this.ball.r, this.ball.y - this.ball.r, this.ball.r * 2, this.ball.r * 2);

    // particles
    this.particles.render(ctx);

    // HUD
    ctx.fillStyle = '#00f0ff';
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.fillText(`SCORE ${this.score.toString().padStart(5, '0')}`, 4, 10);
    ctx.fillStyle = '#ffe600';
    ctx.fillText(`L${this.level}  ♥${this.lives}`, PLAYFIELD.width - 60, 10);

    if (this.phase === 'levelClear') {
      ctx.fillStyle = '#ffe600';
      ctx.font = '12px "Press Start 2P", monospace';
      ctx.fillText('LEVEL CLEAR', PLAYFIELD.width / 2 - 50, PLAYFIELD.height / 2);
    } else if (this.phase === 'lifeLost') {
      ctx.fillStyle = '#ff2bd6';
      ctx.font = '10px "Press Start 2P", monospace';
      ctx.fillText('READY...', PLAYFIELD.width / 2 - 30, PLAYFIELD.height / 2);
    }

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

const breakout: GameModule = {
  meta: { id: 'breakout', title: 'BREAKOUT', paletteHint: ['#ff2bd6', '#ffe600', '#00f0ff'] },
  mount(host, services) {
    return new BreakoutInstance(host, services);
  },
  attract(canvas) {
    return makeAttract(canvas);
  },
};

export default breakout;
