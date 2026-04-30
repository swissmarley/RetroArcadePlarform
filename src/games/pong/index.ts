import type {
  GameModule, GameInstance, GameHost, Services, InputFrame,
} from '../../runtime/GameModule.js';
import {
  PADDLE_MAX_VY, PADDLE_X_LEFT, PADDLE_X_RIGHT,
  BALL_BASE_SPEED, SERVE_COUNTDOWN_MS,
  type Paddle, type Ball, type Side,
  makePaddle, makeBall, clampPaddleY,
} from './entities.js';
import { drawScene, fitToCanvas, type Scene } from './render.js';
import { makeAttract } from './attract.js';

type Phase =
  | { kind: 'serving'; countdownMs: number; toward: Side }
  | { kind: 'rallying' }
  | { kind: 'aceFlash'; remainingMs: number }
  | { kind: 'over'; remainingMs: number };

const LAUNCH_MIN_DEG = 15;
const LAUNCH_MAX_DEG = 25;

class PongInstance implements GameInstance {
  private host: GameHost;
  private services: Services;
  private paddleL: Paddle = makePaddle(PADDLE_X_LEFT);
  private paddleR: Paddle = makePaddle(PADDLE_X_RIGHT);
  private ball: Ball = makeBall();
  private score = 0;
  private hits = 0;
  private phase: Phase = { kind: 'serving', countdownMs: SERVE_COUNTDOWN_MS, toward: 'right' };
  private rng: () => number;
  private paused = false;

  constructor(host: GameHost, services: Services, rng: () => number = Math.random) {
    this.host = host;
    this.services = services;
    this.rng = rng;
  }

  tick(dtMs: number, input: InputFrame): void {
    if (this.paused) return;
    const dtSec = dtMs / 1000;

    // Player paddle
    const axisY = input.axis.y;
    let dirY = 0;
    if (Math.abs(axisY) > 0) dirY = axisY;
    else if (input.held.has('down')) dirY = +1;
    else if (input.held.has('up')) dirY = -1;
    this.paddleL = {
      ...this.paddleL,
      y: clampPaddleY(this.paddleL.y + dirY * PADDLE_MAX_VY * dtSec),
      vy: dirY * PADDLE_MAX_VY,
    };

    // Phase machine
    if (this.phase.kind === 'serving') {
      this.tickServing(dtMs);
    }
    // (rallying / aceFlash / over implemented in later tasks)
  }

  private tickServing(dtMs: number): void {
    if (this.phase.kind !== 'serving') return;
    const next = this.phase.countdownMs - dtMs;
    if (next > 0) {
      this.phase = { ...this.phase, countdownMs: next };
      return;
    }
    // Launch.
    const toward = this.phase.toward;
    const angleDeg = LAUNCH_MIN_DEG + this.rng() * (LAUNCH_MAX_DEG - LAUNCH_MIN_DEG);
    const angle = angleDeg * (Math.PI / 180);
    const sx = toward === 'right' ? +1 : -1;
    const sy = this.rng() < 0.5 ? -1 : +1;
    this.ball = {
      ...this.ball,
      vx: BALL_BASE_SPEED * Math.cos(angle) * sx,
      vy: BALL_BASE_SPEED * Math.sin(angle) * sy,
      speed: BALL_BASE_SPEED,
    };
    this.phase = { kind: 'rallying' };
  }

  render(ctx: CanvasRenderingContext2D): void {
    const cw = this.host.canvas.width;
    const ch = this.host.canvas.height;
    ctx.save();
    fitToCanvas(ctx, cw, ch);
    const scene: Scene = {
      paddleL: this.paddleL,
      paddleR: this.paddleR,
      ball: this.ball,
      ballVisible: this.phase.kind === 'rallying' || this.phase.kind === 'over',
      score: this.score,
      hits: this.hits,
      hudVisible: true,
      countdownText: this.serveText(),
      aceFlash: this.phase.kind === 'aceFlash',
      gameOver: this.phase.kind === 'over',
    };
    drawScene(ctx, scene);
    ctx.restore();
  }

  private serveText(): string | null {
    if (this.phase.kind !== 'serving') return null;
    const ms = this.phase.countdownMs;
    if (ms > 800) return '3';
    if (ms > 500) return '2';
    if (ms > 200) return '1';
    return 'GO';
  }

  pause(): void { this.paused = true; }
  resume(): void { this.paused = false; }
  teardown(): void { /* nothing to release */ }

  // Test-only debug surface. Not part of GameInstance.
  __debug() {
    return {
      phase: this.phase.kind,
      paddleL: { ...this.paddleL },
      paddleR: { ...this.paddleR },
      ball: { ...this.ball },
      score: this.score,
      hits: this.hits,
    };
  }
}

const pong: GameModule = {
  meta: { id: 'pong', title: 'PONG' },
  mount(host: GameHost, services: Services): GameInstance {
    return new PongInstance(host, services);
  },
  attract(canvas: HTMLCanvasElement) {
    return makeAttract(canvas);
  },
};

export default pong;
