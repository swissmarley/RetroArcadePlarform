import type { Vec2 } from './entities.js';
import {
  GRAVITY, AIR_DRAG, ROLL_FRICTION, V_ROLL,
  SUBSTEPS_BASE, SUBSTEPS_MAX, V_HIGH,
  type Ball,
} from './entities.js';

export const v2 = {
  add: (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y }),
  sub: (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y }),
  scale: (a: Vec2, s: number): Vec2 => ({ x: a.x * s, y: a.y * s }),
  dot: (a: Vec2, b: Vec2): number => a.x * b.x + a.y * b.y,
  cross: (a: Vec2, b: Vec2): number => a.x * b.y - a.y * b.x,
  len: (a: Vec2): number => Math.hypot(a.x, a.y),
  norm: (a: Vec2): Vec2 => {
    const l = Math.hypot(a.x, a.y);
    return l > 1e-9 ? { x: a.x / l, y: a.y / l } : { x: 0, y: 0 };
  },
  perpLeft: (a: Vec2): Vec2 => ({ x: -a.y, y: a.x }),
};

export interface SweptHit {
  toi: number;
  point: Vec2;
  normal: Vec2;
}

export function sweptCircleSegment(
  p: Vec2, d: Vec2, r: number,
  a: Vec2, b: Vec2,
): SweptHit | null {
  const ab = v2.sub(b, a);
  const abLen = v2.len(ab);
  if (abLen < 1e-9) return null;
  const t = v2.norm(ab);
  let n: Vec2 = { x: -t.y, y: t.x };
  const sideSign = v2.dot(v2.sub(p, a), n);
  if (sideSign < 0) n = { x: -n.x, y: -n.y };

  const dist0 = v2.dot(v2.sub(p, a), n);
  const distVel = v2.dot(d, n);

  let lineToi = -1;
  if (Math.abs(distVel) < 1e-9) {
    if (dist0 > r || dist0 < 0) return null;
    lineToi = 0;
  } else {
    lineToi = (r - dist0) / distVel;
    if (lineToi < 0 || lineToi > 1) {
      const eA = sweptCircleCircleStatic(p, d, r, a, 0);
      const eB = sweptCircleCircleStatic(p, d, r, b, 0);
      return eA && eB ? (eA.toi <= eB.toi ? eA : eB) : (eA ?? eB);
    }
  }

  const contactCentre = v2.add(p, v2.scale(d, lineToi));
  const along = v2.dot(v2.sub(contactCentre, a), t);
  if (along >= 0 && along <= abLen) {
    return {
      toi: lineToi,
      point: v2.add(a, v2.scale(t, along)),
      normal: n,
    };
  }
  const eA = sweptCircleCircleStatic(p, d, r, a, 0);
  const eB = sweptCircleCircleStatic(p, d, r, b, 0);
  return eA && eB ? (eA.toi <= eB.toi ? eA : eB) : (eA ?? eB);
}

function sweptCircleCircleStatic(p: Vec2, d: Vec2, r: number, c: Vec2, cr: number): SweptHit | null {
  const m = v2.sub(p, c);
  const radiusSum = r + cr;
  const aQ = v2.dot(d, d);
  if (aQ < 1e-12) return null;
  const bQ = 2 * v2.dot(m, d);
  const cQ = v2.dot(m, m) - radiusSum * radiusSum;
  const disc = bQ * bQ - 4 * aQ * cQ;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  const t = (-bQ - sq) / (2 * aQ);
  if (t < 0 || t > 1) return null;
  const contactCentre = v2.add(p, v2.scale(d, t));
  const n = v2.norm(v2.sub(contactCentre, c));
  return { toi: t, point: v2.add(c, v2.scale(n, cr)), normal: n };
}

export function sweptCircleCircle(
  p: Vec2, d: Vec2, r: number,
  c: Vec2, cr: number,
): SweptHit | null {
  const m = v2.sub(p, c);
  const radiusSum = r + cr;
  const aQ = v2.dot(d, d);
  if (aQ < 1e-12) return null;
  const bQ = 2 * v2.dot(m, d);
  const cQ = v2.dot(m, m) - radiusSum * radiusSum;
  const disc = bQ * bQ - 4 * aQ * cQ;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  const t = (-bQ - sq) / (2 * aQ);
  if (t < 0 || t > 1) return null;
  const contactCentre = v2.add(p, v2.scale(d, t));
  const n = v2.norm(v2.sub(contactCentre, c));
  return { toi: t, point: v2.add(c, v2.scale(n, cr)), normal: n };
}

export function reflect(v: Vec2, n: Vec2, e: number): Vec2 {
  const vn = v2.dot(v, n);
  if (vn >= 0) return v;
  const normalPart = v2.scale(n, vn);
  const tangentPart = v2.sub(v, normalPart);
  const reflected = v2.sub(tangentPart, v2.scale(n, vn * e));
  return reflected;
}

export interface StaticSegment { a: Vec2; b: Vec2; restitution: number }
export interface CircleCollider { pos: Vec2; radius: number; restitution: number; onHit?: (ball: Ball, normal: Vec2) => void }

export function resolveBallBall(a: Ball, b: Ball): void {
  const delta = v2.sub(b.pos, a.pos);
  const dist = v2.len(delta);
  const sumR = a.radius + b.radius;
  if (dist >= sumR || dist < 1e-9) return;
  const n = v2.scale(delta, 1 / dist);
  const overlap = sumR - dist;
  a.pos = v2.sub(a.pos, v2.scale(n, overlap / 2));
  b.pos = v2.add(b.pos, v2.scale(n, overlap / 2));
  const va = v2.dot(a.vel, n);
  const vb = v2.dot(b.vel, n);
  if (vb - va >= 0) return;
  const diff = (vb - va);
  a.vel = v2.add(a.vel, v2.scale(n, diff));
  b.vel = v2.sub(b.vel, v2.scale(n, diff));
}

export function stepBalls(
  balls: Ball[],
  dt: number,
  segments: StaticSegment[],
  circles: CircleCollider[],
): void {
  for (const ball of balls) {
    if (!ball.alive) continue;

    // Velocity is in px/s, dt is in seconds. Apply gravity + drag/friction first.
    ball.vel.y += GRAVITY * dt;
    const speed = v2.len(ball.vel);
    if (speed > 0) {
      const dragFactor = Math.max(0, 1 - AIR_DRAG * speed * dt);
      ball.vel = v2.scale(ball.vel, dragFactor);
      if (speed < V_ROLL) {
        const dec = ROLL_FRICTION * dt;
        const newSpeed = Math.max(0, speed - dec);
        ball.vel = v2.scale(v2.norm(ball.vel), newSpeed);
      }
    }

    // Adaptive substep CCD: higher speeds get more passes to catch tunneling.
    const speed2 = v2.len(ball.vel);
    const substeps = speed2 > V_HIGH
      ? Math.min(SUBSTEPS_MAX, SUBSTEPS_BASE + Math.ceil((speed2 - V_HIGH) / 250))
      : SUBSTEPS_BASE;

    let remainingTime = dt;
    for (let s = 0; s < substeps && remainingTime > 1e-9; s++) {
      const stepTime = remainingTime;             // sweep the whole remaining time each substep
      const disp = v2.scale(ball.vel, stepTime);  // displacement = vel * time

      let earliest: { hit: SweptHit; e: number; circle?: CircleCollider } | null = null;
      for (const seg of segments) {
        const h = sweptCircleSegment(ball.pos, disp, ball.radius, seg.a, seg.b);
        if (h && (!earliest || h.toi < earliest.hit.toi)) {
          earliest = { hit: h, e: seg.restitution };
        }
      }
      for (const c of circles) {
        const h = sweptCircleCircle(ball.pos, disp, ball.radius, c.pos, c.radius);
        if (h && (!earliest || h.toi < earliest.hit.toi)) {
          earliest = { hit: h, e: c.restitution, circle: c };
        }
      }

      if (!earliest) {
        ball.pos = v2.add(ball.pos, disp);
        remainingTime = 0;
        break;
      }

      ball.pos = v2.add(ball.pos, v2.scale(disp, earliest.hit.toi));
      ball.pos = v2.add(ball.pos, v2.scale(earliest.hit.normal, 0.01));
      ball.vel = reflect(ball.vel, earliest.hit.normal, earliest.e);
      if (earliest.circle?.onHit) earliest.circle.onHit(ball, earliest.hit.normal);
      remainingTime -= stepTime * earliest.hit.toi;
    }
  }
}
