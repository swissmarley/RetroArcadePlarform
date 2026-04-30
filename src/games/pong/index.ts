import type {
  GameModule, GameInstance, GameHost, Services, InputFrame,
} from '../../runtime/GameModule.js';
import {
  VIEW_W,
  COURT_TOP, COURT_BOTTOM,
  PADDLE_H, BALL_SIZE,
  PADDLE_MAX_VY, PADDLE_X_LEFT, PADDLE_X_RIGHT,
  BALL_BASE_SPEED, BALL_SPEED_CAP, BALL_SPEED_PER_HIT,
  SERVE_COUNTDOWN_MS, ACE_FLASH_MS, GAMEOVER_HOLD_MS,
  type Paddle, type Ball, type Side, type AdvanceEvent,
  makePaddle, makeBall, clampPaddleY, advanceBall,
} from './entities.js';
import {
  predictBallY, cpuMaxSpeed, whiffChance,
} from './ai.js';
import { drawScene, fitToCanvas, type Scene } from './render.js';
import { makeAttract } from './attract.js';

type Phase =
  | { kind: 'serving'; countdownMs: number; toward: Side }
  | { kind: 'rallying' }
  | { kind: 'aceFlash'; remainingMs: number }
  | { kind: 'over'; remainingMs: number };

const LAUNCH_MIN_DEG = 15;
const LAUNCH_MAX_DEG = 25;
const WHIFF_TRIGGER_X = 200;
const COURT_CENTER_Y = (COURT_TOP + COURT_BOTTOM) / 2;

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
  private cpuWhiffing = false;
  private whiffRolled = false;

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

    if (this.phase.kind === 'serving') {
      this.tickServing(dtMs);
    } else if (this.phase.kind === 'rallying') {
      this.tickRallying(dtSec);
    } else if (this.phase.kind === 'aceFlash') {
      this.tickAceFlash(dtMs);
    } else if (this.phase.kind === 'over') {
      this.tickOver(dtMs);
    }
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

  private tickRallying(dtSec: number): void {
    this.tickCpu(dtSec);

    const result = advanceBall(
      this.ball,
      [
        { side: 'left',  paddle: this.paddleL },
        { side: 'right', paddle: this.paddleR },
      ],
      dtSec,
    );
    this.ball = result.ball;
    for (const ev of result.events) this.handleAdvanceEvent(ev);

    if (this.ball.x + BALL_SIZE < 0) {
      this.services.audio.play('gameover');
      this.phase = { kind: 'over', remainingMs: GAMEOVER_HOLD_MS };
      return;
    }
    if (this.ball.x > VIEW_W) {
      this.score += 5;
      this.phase = { kind: 'aceFlash', remainingMs: ACE_FLASH_MS };
      this.cpuWhiffing = false;
      return;
    }
  }

  private handleAdvanceEvent(ev: AdvanceEvent): void {
    if (ev.kind === 'wall-bounce') {
      this.services.audio.play('wall-bounce');
      return;
    }
    if (ev.kind === 'paddle-hit') {
      this.services.audio.play('paddle-bounce');
      if (ev.side === 'left') {
        this.hits += 1;
        this.score += 1;
        // New trip toward CPU; allow a fresh whiff roll.
        this.whiffRolled = false;
        this.cpuWhiffing = false;
        // Floor-ramp ball speed by hits.
        const floored = Math.min(BALL_SPEED_CAP, BALL_BASE_SPEED + this.hits * BALL_SPEED_PER_HIT);
        if (this.ball.speed < floored) {
          const angle = Math.atan2(this.ball.vy, this.ball.vx);
          this.ball = {
            ...this.ball,
            vx: floored * Math.cos(angle),
            vy: floored * Math.sin(angle),
            speed: floored,
          };
        }
      }
    }
  }

  private tickCpu(dtSec: number): void {
    // Whiff roll: when ball crosses x=200 moving toward CPU, roll once.
    if (
      !this.whiffRolled
      && this.ball.vx > 0
      && this.ball.x >= WHIFF_TRIGGER_X
    ) {
      this.whiffRolled = true;
      if (this.rng() < whiffChance(this.hits)) {
        this.cpuWhiffing = true;
      }
    }

    if (this.cpuWhiffing) return;

    const maxSpeed = cpuMaxSpeed(this.hits);
    let targetCenter: number;
    if (this.ball.vx > 0) {
      const predicted = predictBallY(this.ball, this.paddleR.x);
      targetCenter = predicted + BALL_SIZE / 2;
    } else {
      targetCenter = COURT_CENTER_Y;
    }
    const paddleCenter = this.paddleR.y + PADDLE_H / 2;
    const delta = targetCenter - paddleCenter;
    const easeFactor = this.ball.vx > 0 ? 1.0 : 0.5;
    const maxStep = maxSpeed * easeFactor * dtSec;
    const step = Math.max(-maxStep, Math.min(maxStep, delta));
    this.paddleR = {
      ...this.paddleR,
      y: clampPaddleY(this.paddleR.y + step),
      vy: step / dtSec,
    };
  }

  private tickAceFlash(dtMs: number): void {
    if (this.phase.kind !== 'aceFlash') return;
    const remaining = this.phase.remainingMs - dtMs;
    if (remaining > 0) {
      this.phase = { kind: 'aceFlash', remainingMs: remaining };
      return;
    }
    this.ball = makeBall();
    this.whiffRolled = false;
    this.cpuWhiffing = false;
    this.phase = { kind: 'serving', countdownMs: SERVE_COUNTDOWN_MS, toward: 'left' };
  }

  private tickOver(dtMs: number): void {
    if (this.phase.kind !== 'over') return;
    const remaining = this.phase.remainingMs - dtMs;
    if (remaining > 0) {
      this.phase = { kind: 'over', remainingMs: remaining };
      return;
    }
    this.services.exit('gameover', this.score);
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

  // Test-only.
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

  // Test-only.
  __forceRally(b: { x: number; y: number; vx: number; vy: number; speed: number }): void {
    this.ball = { ...b };
    this.phase = { kind: 'rallying' };
    this.whiffRolled = false;
    this.cpuWhiffing = false;
  }

  // Test-only.
  __setCpuWhiff(on: boolean): void {
    this.cpuWhiffing = on;
    this.whiffRolled = true;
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
