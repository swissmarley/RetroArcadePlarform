import type { AttractHandle } from '../../runtime/GameModule.js';
import {
  PADDLE_X_LEFT, PADDLE_X_RIGHT, PADDLE_H, PADDLE_MAX_VY, BALL_SIZE,
  VIEW_W, VIEW_H,
  makePaddle, makeBall, clampPaddleY, advanceBall,
  type Paddle, type Ball,
} from './entities.js';
import { drawScene, fitToCanvas, type Scene } from './render.js';

const ATTRACT_BALL_SPEED = 280;

function seededRng(seed = 0xC0FFEE): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function trackToward(paddle: Paddle, targetCenterY: number, dtSec: number): Paddle {
  const center = paddle.y + PADDLE_H / 2;
  const delta = targetCenterY - center;
  const maxStep = PADDLE_MAX_VY * dtSec;
  const step = Math.max(-maxStep, Math.min(maxStep, delta));
  return { ...paddle, y: clampPaddleY(paddle.y + step), vy: step / dtSec };
}

export function makeAttract(canvas: HTMLCanvasElement): AttractHandle {
  const ctx2d = canvas.getContext('2d');
  if (!ctx2d) throw new Error('attract: 2d ctx unavailable');
  const ctx: CanvasRenderingContext2D = ctx2d;

  const rng = seededRng();
  let paddleL: Paddle = makePaddle(PADDLE_X_LEFT);
  let paddleR: Paddle = makePaddle(PADDLE_X_RIGHT);
  let ball: Ball = makeBall();

  function launch(toward: 'left' | 'right'): void {
    const angle = (15 + rng() * 10) * (Math.PI / 180);
    const sx = toward === 'right' ? +1 : -1;
    const sy = rng() < 0.5 ? -1 : +1;
    ball = {
      x: VIEW_W / 2,
      y: VIEW_H / 2,
      vx: ATTRACT_BALL_SPEED * Math.cos(angle) * sx,
      vy: ATTRACT_BALL_SPEED * Math.sin(angle) * sy,
      speed: ATTRACT_BALL_SPEED,
    };
  }

  launch(rng() < 0.5 ? 'left' : 'right');

  function tick(dtMs: number): void {
    const dtSec = dtMs / 1000;
    paddleL = trackToward(paddleL, ball.y + BALL_SIZE / 2, dtSec);
    paddleR = trackToward(paddleR, ball.y + BALL_SIZE / 2, dtSec);

    const result = advanceBall(
      ball,
      [
        { side: 'left',  paddle: paddleL },
        { side: 'right', paddle: paddleR },
      ],
      dtSec,
    );
    ball = result.ball;

    if (ball.x + BALL_SIZE < 0) launch('right');
    else if (ball.x > VIEW_W) launch('left');
  }

  function render(): void {
    const cw = canvas.width;
    const ch = canvas.height;
    ctx.save();
    fitToCanvas(ctx, cw, ch);
    const scene: Scene = {
      paddleL, paddleR, ball,
      ballVisible: true,
      score: 0,
      hits: 0,
      hudVisible: false,
      countdownText: null,
      aceFlash: false,
      gameOver: false,
    };
    drawScene(ctx, scene);
    ctx.restore();
  }

  return {
    tick,
    render: () => render(),
    teardown: () => { /* nothing */ },
  };
}
