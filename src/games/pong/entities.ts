export const VIEW_W = 320;
export const VIEW_H = 240;

export const COURT_TOP = 8;
export const COURT_BOTTOM = 232;

export const PADDLE_W = 4;
export const PADDLE_H = 28;
export const BALL_SIZE = 4;

export const PADDLE_X_LEFT = 8;
export const PADDLE_X_RIGHT = 308;

export const PADDLE_MAX_VY = 320;       // px/s
export const BALL_BASE_SPEED = 180;     // px/s
export const BALL_SPEED_CAP = 720;      // px/s
export const BALL_SPEED_PER_HIT = 18;
export const PADDLE_SPEEDUP = 1.03;
export const MAX_PADDLE_BOUNCE_DEG = 60;

export const SERVE_COUNTDOWN_MS = 1000;
export const ACE_FLASH_MS = 600;
export const GAMEOVER_HOLD_MS = 1500;

export interface Paddle {
  x: number;
  y: number;
  w: number;
  h: number;
  vy: number;
}

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
}

export type Side = 'left' | 'right';

export function makePaddle(x: number): Paddle {
  return { x, y: (VIEW_H - PADDLE_H) / 2, w: PADDLE_W, h: PADDLE_H, vy: 0 };
}

export function makeBall(): Ball {
  return { x: VIEW_W / 2, y: VIEW_H / 2, vx: 0, vy: 0, speed: BALL_BASE_SPEED };
}

export function clampPaddleY(y: number): number {
  const min = COURT_TOP;
  const max = COURT_BOTTOM - PADDLE_H;
  return y < min ? min : y > max ? max : y;
}

/**
 * Compute the post-collision ball state given an incoming ball and the paddle it hit.
 * Caller is responsible for snapping ball x to the paddle face and any score updates.
 * Caller is responsible for floor-ramping speed for player hits (see spec).
 */
export function reflectOffPaddle(ball: Ball, paddle: Paddle): Ball {
  const ballCenterY = ball.y + BALL_SIZE / 2;
  const paddleCenterY = paddle.y + paddle.h / 2;
  let t = (ballCenterY - paddleCenterY) / (paddle.h / 2);
  if (t > 1) t = 1;
  if (t < -1) t = -1;

  const angle = t * MAX_PADDLE_BOUNCE_DEG * (Math.PI / 180);
  const newSpeed = Math.min(BALL_SPEED_CAP, ball.speed * PADDLE_SPEEDUP);
  const dirX = ball.vx >= 0 ? -1 : +1; // flip
  const vx = newSpeed * Math.cos(angle) * dirX;
  const vy = newSpeed * Math.sin(angle);

  return { ...ball, vx, vy, speed: newSpeed };
}

export type AdvanceEvent =
  | { kind: 'wall-bounce' }
  | { kind: 'paddle-hit'; side: Side };

export interface PaddleRef { side: Side; paddle: Paddle }

export interface AdvanceResult {
  ball: Ball;
  events: AdvanceEvent[];
}

const SUBSTEP_MAX_PX = 2;

function aabbOverlap(b: Ball, p: Paddle): boolean {
  return (
    b.x < p.x + p.w &&
    b.x + BALL_SIZE > p.x &&
    b.y < p.y + p.h &&
    b.y + BALL_SIZE > p.y
  );
}

/**
 * Advance `ball` by `dtSec` seconds, slicing motion into substeps so no
 * substep moves more than 2 px (no tunneling). Reflects off top/bottom
 * walls (`COURT_TOP`/`COURT_BOTTOM`) and off any provided paddles.
 *
 * Does NOT detect ball-leaves-court (caller handles `ball.x < 0` / `> VIEW_W`
 * after this returns).
 */
export function advanceBall(
  ball: Ball,
  paddles: ReadonlyArray<PaddleRef>,
  dtSec: number,
): AdvanceResult {
  const events: AdvanceEvent[] = [];
  const totalDist = Math.hypot(ball.vx, ball.vy) * dtSec;
  const steps = Math.max(1, Math.ceil(totalDist / SUBSTEP_MAX_PX));
  const stepDt = dtSec / steps;
  let b: Ball = { ...ball };

  for (let i = 0; i < steps; i++) {
    b = { ...b, x: b.x + b.vx * stepDt, y: b.y + b.vy * stepDt };

    // Walls
    if (b.y < COURT_TOP) {
      b = { ...b, y: COURT_TOP, vy: -b.vy };
      events.push({ kind: 'wall-bounce' });
    } else if (b.y + BALL_SIZE > COURT_BOTTOM) {
      b = { ...b, y: COURT_BOTTOM - BALL_SIZE, vy: -b.vy };
      events.push({ kind: 'wall-bounce' });
    }

    // Paddles
    for (const ref of paddles) {
      if (!aabbOverlap(b, ref.paddle)) continue;
      // Only register a hit if the ball is moving toward this paddle's interior.
      const movingTowardLeft  = ref.side === 'left'  && b.vx < 0;
      const movingTowardRight = ref.side === 'right' && b.vx > 0;
      if (!movingTowardLeft && !movingTowardRight) continue;

      const reflected = reflectOffPaddle(b, ref.paddle);
      // Snap ball x to the outside face of the paddle.
      const snappedX = ref.side === 'left'
        ? ref.paddle.x + ref.paddle.w
        : ref.paddle.x - BALL_SIZE;
      b = { ...reflected, x: snappedX };
      events.push({ kind: 'paddle-hit', side: ref.side });
      break; // only one paddle hit per substep
    }
  }

  return { ball: b, events };
}
