import { describe, it, expect } from 'vitest';
import { buildBricks, isClear } from '../../../src/games/breakout/level.js';

describe('buildBricks', () => {
  it('produces 8 columns × 6 rows = 48 bricks', () => {
    const bricks = buildBricks({ width: 320, height: 240 });
    expect(bricks).toHaveLength(48);
  });

  it('top two rows are magenta worth 50 points each', () => {
    const bricks = buildBricks({ width: 320, height: 240 });
    const top = bricks.filter((b) => b.points === 50);
    expect(top).toHaveLength(16);
    expect(top[0]?.color).toBe('#ff2bd6');
  });

  it('all bricks have hp=1', () => {
    const bricks = buildBricks({ width: 320, height: 240 });
    expect(bricks.every((b) => b.hp === 1)).toBe(true);
  });
});

describe('isClear', () => {
  it('false when any brick remains', () => {
    const bricks = buildBricks({ width: 320, height: 240 });
    expect(isClear(bricks)).toBe(false);
  });

  it('true when array is empty', () => {
    expect(isClear([])).toBe(true);
  });
});
