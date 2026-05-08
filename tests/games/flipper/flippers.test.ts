import { describe, expect, it } from 'vitest';
import { tickFlipper, flipperSegment, applyFlipperContact } from '../../../src/games/flipper/flippers.js';
import { buildFlippers } from '../../../src/games/flipper/table.js';
import type { Ball } from '../../../src/games/flipper/entities.js';
import { FLIPPER_OMEGA } from '../../../src/games/flipper/entities.js';

describe('tickFlipper', () => {
  it('moves toward active angle when held and clamps angular velocity', () => {
    const f = buildFlippers().left;
    f.held = true;
    const before = f.angleRad;
    tickFlipper(f, 1 / 60);
    expect(Math.abs(f.angVel)).toBeLessThanOrEqual(FLIPPER_OMEGA + 1e-6);
    expect(f.angleRad).not.toBe(before);
  });

  it('returns to rest when released', () => {
    const f = buildFlippers().left;
    f.angleRad = f.activeAngleRad;
    f.held = false;
    for (let i = 0; i < 30; i++) tickFlipper(f, 1 / 60);
    expect(Math.abs(f.angleRad - f.restAngleRad)).toBeLessThan(0.05);
  });
});

describe('flipperSegment', () => {
  it('endpoints are pivot and pivot+L*(cos,sin)', () => {
    const f = buildFlippers().left;
    const seg = flipperSegment(f);
    expect(seg.a).toEqual(f.pivot);
    expect(seg.b.x).toBeCloseTo(f.pivot.x + 50 * Math.cos(f.angleRad));
    expect(seg.b.y).toBeCloseTo(f.pivot.y + 50 * Math.sin(f.angleRad));
  });
});

describe('applyFlipperContact', () => {
  it('imparts upward (negative-y) velocity when a held flipper rises into a ball', () => {
    const f = buildFlippers().left;
    f.held = true;
    f.angVel = -FLIPPER_OMEGA;
    const ball: Ball = { pos: { x: f.pivot.x + 30, y: f.pivot.y - 10 }, vel: { x: 0, y: 0 }, radius: 7, alive: true };
    const normal = { x: 0, y: -1 };
    const contact = { x: f.pivot.x + 30, y: f.pivot.y - 7 };
    applyFlipperContact(ball, f, contact, normal);
    expect(ball.vel.y).toBeLessThan(0);
  });
});

import { cradleClamp } from '../../../src/games/flipper/flippers.js';

describe('cradleClamp', () => {
  it('locks low-speed ball velocity to surface velocity at the contact point', () => {
    const f = buildFlippers().left;
    f.held = true;
    f.angVel = 0.5;
    // Place the ball directly on the flipper segment, halfway along the bar.
    const tipDir = { x: Math.cos(f.angleRad), y: Math.sin(f.angleRad) };
    const halfway = { x: f.pivot.x + 25 * tipDir.x, y: f.pivot.y + 25 * tipDir.y };
    const ball: Ball = { pos: halfway, vel: { x: 5, y: 5 }, radius: 7, alive: true };
    cradleClamp(ball, f);
    // Surface vel at contact = ω × r where r = (contact - pivot) = 25 * tipDir
    // ω × r in 2D = (-ω*r.y, ω*r.x)
    expect(ball.vel.x).toBeCloseTo(-0.5 * 25 * tipDir.y, 2);
    expect(ball.vel.y).toBeCloseTo(0.5 * 25 * tipDir.x, 2);
  });

  it('does nothing when the ball is too far from the flipper segment', () => {
    const f = buildFlippers().left;
    f.held = true;
    f.angVel = 0.5;
    const ball: Ball = { pos: { x: f.pivot.x + 30, y: f.pivot.y - 30 }, vel: { x: 5, y: 5 }, radius: 7, alive: true };
    const before = { ...ball.vel };
    cradleClamp(ball, f);
    expect(ball.vel).toEqual(before);
  });

  it('does nothing when ball is fast or flipper not held', () => {
    const f = buildFlippers().left;
    f.held = false;
    const ball: Ball = { pos: { x: f.pivot.x + 30, y: f.pivot.y - 5 }, vel: { x: 200, y: 0 }, radius: 7, alive: true };
    const before = { ...ball.vel };
    cradleClamp(ball, f);
    expect(ball.vel).toEqual(before);
  });
});
