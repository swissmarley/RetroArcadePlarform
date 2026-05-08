import { describe, expect, it } from 'vitest';
import { sweptCircleSegment, sweptCircleCircle, reflect } from '../../../src/games/flipper/physics.js';

describe('sweptCircleSegment', () => {
  it('returns null when there is no collision', () => {
    const hit = sweptCircleSegment(
      { x: 0, y: 0 }, { x: 10, y: 0 }, 1,
      { x: 0, y: 5 }, { x: 10, y: 5 },
    );
    expect(hit).toBeNull();
  });

  it('detects head-on collision and returns toi in (0,1]', () => {
    const hit = sweptCircleSegment(
      { x: 5, y: 0 }, { x: 0, y: 10 }, 1,
      { x: 0, y: 5 }, { x: 10, y: 5 },
    );
    expect(hit).not.toBeNull();
    expect(hit!.toi).toBeGreaterThan(0);
    expect(hit!.toi).toBeLessThanOrEqual(1);
    expect(hit!.normal.y).toBeLessThan(-0.99);
  });

  it('does not tunnel a 1-px wall at high speed', () => {
    const dt = 0.1;
    const v = { x: 0, y: 2000 };
    const hit = sweptCircleSegment(
      { x: 5, y: 0 }, { x: v.x * dt, y: v.y * dt }, 1,
      { x: 0, y: 100 }, { x: 10, y: 100 },
    );
    expect(hit).not.toBeNull();
    expect(hit!.toi).toBeGreaterThan(0);
  });
});

describe('sweptCircleCircle', () => {
  it('returns null when paths do not intersect', () => {
    const hit = sweptCircleCircle({ x: 0, y: 0 }, { x: 10, y: 0 }, 1, { x: 5, y: 10 }, 1);
    expect(hit).toBeNull();
  });

  it('detects head-on circle collision', () => {
    const hit = sweptCircleCircle({ x: 0, y: 0 }, { x: 10, y: 0 }, 1, { x: 5, y: 0 }, 1);
    expect(hit).not.toBeNull();
    expect(hit!.toi).toBeCloseTo(0.3, 1);
    expect(hit!.normal.x).toBeLessThan(-0.99);
  });
});

describe('reflect', () => {
  it('flips the normal component and preserves tangential', () => {
    const out = reflect({ x: 1, y: -1 }, { x: 0, y: 1 }, 1);
    expect(out.x).toBeCloseTo(1);
    expect(out.y).toBeCloseTo(1);
  });

  it('applies restitution to normal component only', () => {
    const out = reflect({ x: 1, y: -2 }, { x: 0, y: 1 }, 0.5);
    expect(out.x).toBeCloseTo(1);
    expect(out.y).toBeCloseTo(1);
  });
});

import { resolveBallBall } from '../../../src/games/flipper/physics.js';

describe('resolveBallBall', () => {
  it('exchanges velocity components along the line of centres for equal masses', () => {
    const a: Ball = { pos: { x: 0, y: 0 }, vel: { x: 100, y: 0 }, radius: 7, alive: true };
    const b: Ball = { pos: { x: 13, y: 0 }, vel: { x: 0, y: 0 }, radius: 7, alive: true };
    resolveBallBall(a, b);
    expect(a.vel.x).toBeCloseTo(0);
    expect(b.vel.x).toBeCloseTo(100);
  });
});

import { stepBalls } from '../../../src/games/flipper/physics.js';
import type { Ball } from '../../../src/games/flipper/entities.js';
import { stepBallsWithFixtures } from '../../../src/games/flipper/simulation.js';
import { buildFixtures, buildFlippers } from '../../../src/games/flipper/table.js';
import { POP_KICK_MAX } from '../../../src/games/flipper/entities.js';

describe('stepBalls', () => {
  it('lets a free-falling ball accelerate under gravity', () => {
    const balls: Ball[] = [{ pos: { x: 100, y: 100 }, vel: { x: 0, y: 0 }, radius: 7, alive: true }];
    stepBalls(balls, 1 / 60, [], []);
    expect(balls[0]!.vel.y).toBeGreaterThan(0);
    expect(balls[0]!.pos.y).toBeGreaterThan(100);
  });

  it('reflects off a horizontal floor segment without tunneling', () => {
    // 5000 px/s * (1/60) s = ~83 px displacement; ball at y=50 reaches floor at y=100.
    const balls: Ball[] = [{ pos: { x: 100, y: 50 }, vel: { x: 0, y: 5000 }, radius: 7, alive: true }];
    const floor = [{ a: { x: 0, y: 100 }, b: { x: 200, y: 100 }, restitution: 1.0 }];
    stepBalls(balls, 1 / 60, floor, []);
    expect(balls[0]!.vel.y).toBeLessThan(0);
    expect(balls[0]!.pos.y).toBeLessThan(100);
  });

  it('does not tunnel through a thin wall at very high speed', () => {
    // 12000 px/s * (1/60) = 200 px displacement, far exceeding the wall thickness.
    const balls: Ball[] = [{ pos: { x: 100, y: 0 }, vel: { x: 0, y: 12000 }, radius: 7, alive: true }];
    const floor = [{ a: { x: 0, y: 100 }, b: { x: 200, y: 100 }, restitution: 0.7 }];
    stepBalls(balls, 1 / 60, floor, []);
    expect(balls[0]!.pos.y).toBeLessThan(100);
  });
});

describe('stepBallsWithFixtures', () => {
  it('a slow ball touching a pop bumper gets a kick close to POP_KICK_MAX', () => {
    const fixtures = buildFixtures();
    const flippers = buildFlippers();
    const bumper = fixtures.popBumpers[0]!;
    const balls: Ball[] = [{
      pos: { x: bumper.pos.x - bumper.radius - 8, y: bumper.pos.y },
      vel: { x: 50, y: 0 },
      radius: 7, alive: true,
    }];
    const events: any[] = [];
    stepBallsWithFixtures(balls, 1 / 60, fixtures, flippers, events);
    expect(events.find(e => e.type === 'bumper-hit')).toBeTruthy();
    const speed = Math.hypot(balls[0]!.vel.x, balls[0]!.vel.y);
    expect(speed).toBeGreaterThan(POP_KICK_MAX * 0.5);
  });

  it('drop target gets knocked down and emits an event', () => {
    const fixtures = buildFixtures();
    const flippers = buildFlippers();
    const t = fixtures.dropTargets[1]!;
    const midX = (t.a.x + t.b.x) / 2;
    // Ball must reach the target in dt=1/60s; need vel ~ (target-start) * 60 = ~600 px/s minimum.
    const balls: Ball[] = [{ pos: { x: midX, y: t.a.y - 10 }, vel: { x: 0, y: 1500 }, radius: 7, alive: true }];
    const events: any[] = [];
    stepBallsWithFixtures(balls, 1 / 60, fixtures, flippers, events);
    expect(t.down).toBe(true);
    expect(events.find(e => e.type === 'drop-target-hit' && e.id === t.id)).toBeTruthy();
  });
});
