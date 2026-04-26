import type { AttractHandle } from '../../runtime/GameModule.js';
import type { Ball, Paddle, Brick, Bounds } from './entities.js';
import { reflectBallOnWalls, reflectBallOnPaddle, reflectBallOnBrick } from './physics.js';
import { buildBricks } from './level.js';
import { ParticleField } from './particles.js';

const PLAYFIELD: Bounds = { width: 320, height: 240 };
const BALL_SPEED = 0.18;

export function makeAttract(canvas: HTMLCanvasElement): AttractHandle {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('attract: 2d ctx unavailable');

  let bricks: Brick[] = buildBricks(PLAYFIELD);
  const paddle: Paddle = { x: PLAYFIELD.width / 2 - 24, y: PLAYFIELD.height - 18, w: 48, h: 6 };
  const ball: Ball = { x: PLAYFIELD.width / 2, y: PLAYFIELD.height / 2, vx: BALL_SPEED * 0.7, vy: BALL_SPEED * 0.7, r: 2 };
  const particles = new ParticleField();

  function reset(): void {
    bricks = buildBricks(PLAYFIELD);
    ball.x = PLAYFIELD.width / 2; ball.y = PLAYFIELD.height / 2;
    ball.vx = BALL_SPEED * 0.7;   ball.vy = BALL_SPEED * 0.7;
    particles.clear();
  }

  function tick(dt: number): void {
    paddle.x = ball.x - paddle.w / 2;
    paddle.x = Math.max(0, Math.min(PLAYFIELD.width - paddle.w, paddle.x));

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    reflectBallOnWalls(ball, PLAYFIELD);
    reflectBallOnPaddle(ball, paddle);
    for (let i = bricks.length - 1; i >= 0; i--) {
      const br = bricks[i]!;
      if (reflectBallOnBrick(ball, br)) {
        particles.burst(br.x + br.w / 2, br.y + br.h / 2, br.color, 6);
        bricks.splice(i, 1);
        break;
      }
    }
    if (ball.y > PLAYFIELD.height || bricks.length === 0) reset();
    particles.tick(dt);
  }

  function render(ctx2: CanvasRenderingContext2D): void {
    const cw = canvas.width, ch = canvas.height;
    const scale = Math.min(cw / PLAYFIELD.width, ch / PLAYFIELD.height);
    const ox = (cw - PLAYFIELD.width * scale) / 2;
    const oy = (ch - PLAYFIELD.height * scale) / 2;
    ctx2.fillStyle = '#000';
    ctx2.fillRect(0, 0, cw, ch);
    ctx2.save();
    ctx2.translate(ox, oy);
    ctx2.scale(scale, scale);
    for (const b of bricks) {
      ctx2.fillStyle = b.color;
      ctx2.fillRect(b.x, b.y, b.w, b.h);
    }
    ctx2.fillStyle = '#50fa7b';
    ctx2.fillRect(paddle.x, paddle.y, paddle.w, paddle.h);
    ctx2.fillStyle = '#fff';
    ctx2.fillRect(ball.x - ball.r, ball.y - ball.r, ball.r * 2, ball.r * 2);
    particles.render(ctx2);
    ctx2.restore();
  }

  return {
    tick,
    render,
    teardown() { particles.clear(); },
  };
}
