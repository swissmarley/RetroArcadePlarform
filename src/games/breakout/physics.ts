import type { Ball, Paddle, Brick, Bounds } from './entities.js';

export function reflectBallOnWalls(b: Ball, bounds: Bounds): void {
  if (b.x - b.r < 0)        { b.x = b.r;                 b.vx = -b.vx; }
  if (b.x + b.r > bounds.width)  { b.x = bounds.width - b.r;  b.vx = -b.vx; }
  if (b.y - b.r < 0)        { b.y = b.r;                 b.vy = -b.vy; }
  // bottom is intentionally not reflected (life-lost handled by caller)
}

export function reflectBallOnPaddle(b: Ball, p: Paddle): boolean {
  if (b.vy <= 0) return false;
  const overlapsX = b.x + b.r >= p.x && b.x - b.r <= p.x + p.w;
  const overlapsY = b.y + b.r >= p.y && b.y - b.r <= p.y + p.h;
  if (!overlapsX || !overlapsY) return false;
  // place ball just above paddle
  b.y = p.y - b.r;
  // contact location on paddle, -1..1
  const t = (b.x - (p.x + p.w / 2)) / (p.w / 2);
  const speed = Math.hypot(b.vx, b.vy) || 2;
  // steer: blend incoming x with contact-based steer
  const steerX = Math.max(-1, Math.min(1, t));
  const angle = (steerX * Math.PI) / 3; // up to ±60° from vertical
  b.vx = Math.sin(angle) * speed;
  b.vy = -Math.abs(Math.cos(angle) * speed);
  return true;
}

export function reflectBallOnBrick(b: Ball, br: Brick): boolean {
  const overlapsX = b.x + b.r > br.x && b.x - b.r < br.x + br.w;
  const overlapsY = b.y + b.r > br.y && b.y - b.r < br.y + br.h;
  if (!overlapsX || !overlapsY) return false;
  // pick reflection axis by whichever penetration is smaller
  const penLeft   = (b.x + b.r) - br.x;
  const penRight  = (br.x + br.w) - (b.x - b.r);
  const penTop    = (b.y + b.r) - br.y;
  const penBottom = (br.y + br.h) - (b.y - b.r);
  const minH = Math.min(penLeft, penRight);
  const minV = Math.min(penTop, penBottom);
  if (minH < minV) b.vx = -b.vx;
  else             b.vy = -b.vy;
  return true;
}
