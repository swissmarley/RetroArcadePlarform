import type { Vec2 } from './entities.js';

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
