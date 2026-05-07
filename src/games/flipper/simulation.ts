import {
  GRAVITY, AIR_DRAG, ROLL_FRICTION, V_ROLL,
  SUBSTEPS_BASE, SUBSTEPS_MAX, V_HIGH,
  POP_RESTITUTION, POP_KICK_MAX, POP_KICK_VREF, SLING_KICK_MAX,
  type Vec2, type Fixtures, type Flipper, type Ball,
} from './entities.js';
import {
  v2, reflect, sweptCircleSegment, sweptCircleCircle, type SweptHit,
} from './physics.js';
import { sweepBallVsFlipper, applyFlipperContact } from './flippers.js';

export type TriggerEvent =
  | { type: 'rollover'; laneId: number }
  | { type: 'inlane'; side: 'left' | 'right' }
  | { type: 'orbit' }
  | { type: 'saucer-lock'; ballIndex: number }
  | { type: 'spinner-tick' };

export function segmentsIntersect(p1: Vec2, p2: Vec2, q1: Vec2, q2: Vec2): boolean {
  const d1 = v2.cross(v2.sub(p2, p1), v2.sub(q1, p1));
  const d2 = v2.cross(v2.sub(p2, p1), v2.sub(q2, p1));
  const d3 = v2.cross(v2.sub(q2, q1), v2.sub(p1, q1));
  const d4 = v2.cross(v2.sub(q2, q1), v2.sub(p2, q1));
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0))
      && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

export function detectTriggers(
  prevPositions: Vec2[],
  fixtures: Fixtures,
  balls: Ball[],
): TriggerEvent[] {
  const out: TriggerEvent[] = [];
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i]!;
    if (!b.alive) continue;
    const p1 = prevPositions[i]!;
    const p2 = b.pos;
    for (const lane of fixtures.rolloverLanes) {
      if (segmentsIntersect(p1, p2, lane.trigger.a, lane.trigger.b)) {
        out.push({ type: 'rollover', laneId: lane.id });
      }
    }
    for (const il of fixtures.inlanes) {
      if (segmentsIntersect(p1, p2, il.trigger.a, il.trigger.b)) {
        out.push({ type: 'inlane', side: il.side });
      }
    }
    if (segmentsIntersect(p1, p2, fixtures.orbit.trigger.a, fixtures.orbit.trigger.b)) {
      out.push({ type: 'orbit' });
    }
    if (fixtures.saucer.capturing) {
      const dx = b.pos.x - fixtures.saucer.pos.x;
      const dy = b.pos.y - fixtures.saucer.pos.y;
      if (dx * dx + dy * dy <= (fixtures.saucer.radius + b.radius) ** 2) {
        out.push({ type: 'saucer-lock', ballIndex: i });
      }
    }
    const sp = fixtures.spinner;
    const spBoxA: Vec2 = { x: sp.pivot.x, y: sp.pivot.y - sp.halfLen };
    const spBoxB: Vec2 = { x: sp.pivot.x, y: sp.pivot.y + sp.halfLen };
    if (segmentsIntersect(p1, p2, spBoxA, spBoxB)) {
      out.push({ type: 'spinner-tick' });
    }
  }
  return out;
}

export type FixtureEvent =
  | { type: 'bumper-hit'; id: number; point: Vec2 }
  | { type: 'slingshot-hit'; id: number; point: Vec2 }
  | { type: 'drop-target-hit'; id: number; point: Vec2 }
  | { type: 'wall-hit'; point: Vec2 }
  | { type: 'flipper-hit'; side: 'left' | 'right'; point: Vec2 };

type EarliestHit =
  | { kind: 'wall'; hit: SweptHit; e: number }
  | { kind: 'bumper'; hit: SweptHit; id: number }
  | { kind: 'sling'; hit: SweptHit; id: number; segNormal: Vec2 }
  | { kind: 'drop'; hit: SweptHit; id: number }
  | { kind: 'flipper'; hit: SweptHit; side: 'left' | 'right' };

export function stepBallsWithFixtures(
  balls: Ball[],
  dt: number,
  fixtures: Fixtures,
  flippers: { left: Flipper; right: Flipper },
  events: FixtureEvent[],
): void {
  for (const ball of balls) {
    if (!ball.alive) continue;
    integrateOneBall(ball, dt, fixtures, flippers, events);
  }
}

function integrateOneBall(
  ball: Ball, dt: number, fixtures: Fixtures,
  flippers: { left: Flipper; right: Flipper },
  events: FixtureEvent[],
): void {
  // Velocity is in px/s. Apply gravity + drag/rolling friction first.
  ball.vel.y += GRAVITY * dt;
  const speed0 = v2.len(ball.vel);
  if (speed0 > 0) {
    ball.vel = v2.scale(ball.vel, Math.max(0, 1 - AIR_DRAG * speed0 * dt));
    if (speed0 < V_ROLL) {
      const dec = ROLL_FRICTION * dt;
      const ns = Math.max(0, speed0 - dec);
      ball.vel = v2.scale(v2.norm(ball.vel), ns);
    }
  }

  const speed = v2.len(ball.vel);
  const substeps = speed > V_HIGH
    ? Math.min(SUBSTEPS_MAX, SUBSTEPS_BASE + Math.ceil((speed - V_HIGH) / 250))
    : SUBSTEPS_BASE;

  // Resolve existing overlaps/near-contacts with bumpers at frame start (toi=0 contact).
  // A 2-pixel skin tolerance catches balls that just fail to reach the surface in a swept step.
  const BUMPER_SKIN = 2;
  for (const b of fixtures.popBumpers) {
    const diff = v2.sub(ball.pos, b.pos);
    const dist = v2.len(diff);
    const sumR = ball.radius + b.radius;
    if (dist < sumR + BUMPER_SKIN && dist > 1e-9) {
      // Check that ball is actually approaching or already in contact
      const n = v2.norm(diff);
      const approach = v2.dot(ball.vel, n); // positive = moving away
      if (approach < POP_KICK_VREF) {
        // Push ball to contact surface
        ball.pos = v2.add(b.pos, v2.scale(n, sumR + 0.01));
        const speedNow = v2.len(ball.vel);
        const kickFactor = Math.max(0, 1 - speedNow / POP_KICK_VREF);
        ball.vel = reflect(ball.vel, n, POP_RESTITUTION);
        ball.vel = v2.add(ball.vel, v2.scale(n, POP_KICK_MAX * kickFactor));
        events.push({ type: 'bumper-hit', id: b.id, point: v2.add(b.pos, v2.scale(n, b.radius)) });
      }
    }
  }

  let remainingTime = dt;
  for (let s = 0; s < substeps && remainingTime > 1e-9; s++) {
    const stepTime = remainingTime;
    const disp = v2.scale(ball.vel, stepTime);

    // Collect all candidate hits then pick the earliest.
    const candidates: EarliestHit[] = [];

    for (const seg of fixtures.staticSegments) {
      const h = sweptCircleSegment(ball.pos, disp, ball.radius, seg.a, seg.b);
      if (h) candidates.push({ kind: 'wall', hit: h, e: seg.restitution });
    }
    for (const b of fixtures.popBumpers) {
      const h = sweptCircleCircle(ball.pos, disp, ball.radius, b.pos, b.radius);
      if (h) candidates.push({ kind: 'bumper', hit: h, id: b.id });
    }
    for (const sl of fixtures.slingshots) {
      const h = sweptCircleSegment(ball.pos, disp, ball.radius, sl.a, sl.b);
      if (h) candidates.push({ kind: 'sling', hit: h, id: sl.id, segNormal: v2.norm(sl.normal) });
    }
    for (const t of fixtures.dropTargets) {
      if (t.down) continue;
      const h = sweptCircleSegment(ball.pos, disp, ball.radius, t.a, t.b);
      if (h) candidates.push({ kind: 'drop', hit: h, id: t.id });
    }
    {
      const hL = sweepBallVsFlipper(ball, disp, flippers.left);
      if (hL) candidates.push({ kind: 'flipper', hit: hL, side: 'left' });
      const hR = sweepBallVsFlipper(ball, disp, flippers.right);
      if (hR) candidates.push({ kind: 'flipper', hit: hR, side: 'right' });
    }

    let earliest: EarliestHit | undefined;
    for (const c of candidates) {
      if (!earliest || c.hit.toi < earliest.hit.toi) earliest = c;
    }

    if (earliest === undefined) {
      ball.pos = v2.add(ball.pos, disp);
      remainingTime = 0;
      break;
    }

    // Bind to a const so TypeScript can narrow the discriminated union reliably.
    const hit: EarliestHit = earliest;

    ball.pos = v2.add(ball.pos, v2.scale(disp, hit.hit.toi));
    ball.pos = v2.add(ball.pos, v2.scale(hit.hit.normal, 0.01));

    switch (hit.kind) {
      case 'wall':
        ball.vel = reflect(ball.vel, hit.hit.normal, hit.e);
        events.push({ type: 'wall-hit', point: hit.hit.point });
        break;
      case 'bumper': {
        ball.vel = reflect(ball.vel, hit.hit.normal, POP_RESTITUTION);
        const speedNow = v2.len(ball.vel);
        const kickFactor = Math.max(0, 1 - speedNow / POP_KICK_VREF);
        ball.vel = v2.add(ball.vel, v2.scale(hit.hit.normal, POP_KICK_MAX * kickFactor));
        events.push({ type: 'bumper-hit', id: hit.id, point: hit.hit.point });
        break;
      }
      case 'sling': {
        ball.vel = reflect(ball.vel, hit.hit.normal, POP_RESTITUTION);
        const n = hit.segNormal;
        const upfield: Vec2 = { x: n.x, y: -Math.abs(n.y) };
        const speedNow = v2.len(ball.vel);
        const kickFactor = Math.max(0, 1 - speedNow / POP_KICK_VREF);
        ball.vel = v2.add(ball.vel, v2.scale(upfield, SLING_KICK_MAX * kickFactor));
        events.push({ type: 'slingshot-hit', id: hit.id, point: hit.hit.point });
        break;
      }
      case 'drop': {
        const target = fixtures.dropTargets.find(d => d.id === hit.id)!;
        target.down = true;
        ball.vel = reflect(ball.vel, hit.hit.normal, 0.3);
        events.push({ type: 'drop-target-hit', id: target.id, point: hit.hit.point });
        break;
      }
      case 'flipper': {
        const f = hit.side === 'left' ? flippers.left : flippers.right;
        applyFlipperContact(ball, f, hit.hit.point, hit.hit.normal);
        events.push({ type: 'flipper-hit', side: hit.side, point: hit.hit.point });
        break;
      }
    }
    remainingTime -= stepTime * hit.hit.toi;
  }
}
