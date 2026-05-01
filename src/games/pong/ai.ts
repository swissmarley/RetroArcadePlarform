import {
  COURT_TOP, COURT_BOTTOM, BALL_SIZE, PADDLE_MAX_VY,
  type Ball,
} from './entities.js';

/**
 * Predict the y-coordinate (top of ball) where the ball will be when it
 * reaches `targetX` (a paddle face), accounting for top/bottom wall reflections.
 * Returns the current ball.y if the ball is not moving horizontally.
 */
export function predictBallY(ball: Ball, targetX: number): number {
  if (ball.vx === 0) return ball.y;

  const minY = COURT_TOP;
  const maxY = COURT_BOTTOM - BALL_SIZE;

  let x = ball.x;
  let y = ball.y;
  let vx = ball.vx;
  let vy = ball.vy;

  // Walk forward in segments. Each segment ends either at a wall or at targetX,
  // whichever comes first. Cap iterations to defend against degenerate inputs.
  for (let guard = 0; guard < 64; guard++) {
    const dxToTarget = targetX - x;
    if (Math.sign(dxToTarget) !== Math.sign(vx) || dxToTarget === 0) {
      // Past target or sitting on it; return current y clamped to court.
      return Math.max(minY, Math.min(maxY, y));
    }
    const tToTarget = dxToTarget / vx;

    let tToWall = Infinity;
    if (vy > 0) tToWall = (maxY - y) / vy;
    else if (vy < 0) tToWall = (minY - y) / vy;

    if (tToTarget <= tToWall) {
      return Math.max(minY, Math.min(maxY, y + vy * tToTarget));
    }
    // Travel to wall, reflect, continue.
    x += vx * tToWall;
    y += vy * tToWall;
    vy = -vy;
  }

  return Math.max(minY, Math.min(maxY, y));
}

function lerp(a: number, b: number, t: number): number { return a + (b - a) * t; }
function clamp01(t: number): number { return t < 0 ? 0 : t > 1 ? 1 : t; }

/**
 * CPU paddle speed cap as a function of player hit count.
 * 0.92x at hit 0 → 1.05x at hit 30 (clamped).
 */
export function cpuMaxSpeed(hits: number): number {
  return lerp(0.92, 1.05, clamp01(hits / 30)) * PADDLE_MAX_VY;
}

/**
 * Probability the CPU whiffs on this rally segment.
 * 0.04 at hit 0, linearly to 0 at hit 40, then 0 forever.
 */
export function whiffChance(hits: number): number {
  return Math.max(0, 0.04 - hits * 0.001);
}
