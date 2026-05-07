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
