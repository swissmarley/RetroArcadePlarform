import { describe, expect, it } from 'vitest';
import { sweptCircleSegment } from '../../../src/games/flipper/physics.js';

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
