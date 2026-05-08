import {
  FLIPPER_LEN, FLIPPER_OMEGA,
  FLIPPER_RESTITUTION, FLIPPER_FRICTION,
  V_CRADLE,
  type Flipper, type Ball, type Vec2,
} from './entities.js';
import { v2, reflect, sweptCircleSegment } from './physics.js';

export function tickFlipper(f: Flipper, dt: number): void {
  const target = f.held ? f.activeAngleRad : f.restAngleRad;
  const delta = target - f.angleRad;
  const desiredVel = Math.sign(delta) * Math.min(FLIPPER_OMEGA, Math.abs(delta) / dt);
  f.angVel = clamp(desiredVel, -FLIPPER_OMEGA, FLIPPER_OMEGA);
  f.angleRad += f.angVel * dt;
  const lo = Math.min(f.restAngleRad, f.activeAngleRad);
  const hi = Math.max(f.restAngleRad, f.activeAngleRad);
  if (f.angleRad < lo) { f.angleRad = lo; f.angVel = 0; }
  if (f.angleRad > hi) { f.angleRad = hi; f.angVel = 0; }
}

export function flipperSegment(f: Flipper): { a: Vec2; b: Vec2 } {
  return {
    a: f.pivot,
    b: {
      x: f.pivot.x + FLIPPER_LEN * Math.cos(f.angleRad),
      y: f.pivot.y + FLIPPER_LEN * Math.sin(f.angleRad),
    },
  };
}

function surfaceVel(f: Flipper, point: Vec2): Vec2 {
  const r = v2.sub(point, f.pivot);
  return { x: -f.angVel * r.y, y: f.angVel * r.x };
}

export function applyFlipperContact(ball: Ball, f: Flipper, contact: Vec2, normal: Vec2): void {
  const vSurf = surfaceVel(f, contact);
  const relVel = v2.sub(ball.vel, vSurf);
  const reflectedRel = reflect(relVel, normal, FLIPPER_RESTITUTION);
  const t = { x: -normal.y, y: normal.x };
  const tComp = v2.dot(reflectedRel, t);
  const surfTangent = v2.dot(vSurf, t);
  const blended = tComp + (surfTangent - tComp) * FLIPPER_FRICTION;
  const finalRel = v2.add(v2.scale(normal, v2.dot(reflectedRel, normal)), v2.scale(t, blended));
  ball.vel = v2.add(finalRel, vSurf);
}

export function sweepBallVsFlipper(
  ball: Ball, disp: Vec2, f: Flipper,
): { toi: number; point: Vec2; normal: Vec2 } | null {
  const seg = flipperSegment(f);
  return sweptCircleSegment(ball.pos, disp, ball.radius, seg.a, seg.b);
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}

export function cradleClamp(ball: Ball, f: Flipper): void {
  if (!f.held) return;
  if (v2.len(ball.vel) > V_CRADLE) return;
  const seg = flipperSegment(f);
  const ab = v2.sub(seg.b, seg.a);
  const t = v2.dot(v2.sub(ball.pos, seg.a), ab) / v2.dot(ab, ab);
  if (t < 0 || t > 1) return;
  const nearest = v2.add(seg.a, v2.scale(ab, t));
  const dist = v2.len(v2.sub(ball.pos, nearest));
  if (dist > ball.radius + 1.5) return;
  // Surface velocity at the contact point: ω × r where r = (contact - pivot).
  const r = v2.sub(nearest, f.pivot);
  ball.vel = { x: -f.angVel * r.y, y: f.angVel * r.x };
}
