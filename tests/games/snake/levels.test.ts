import { describe, it, expect } from 'vitest';
import {
  parseLayout, stepMsForLevel, layoutForLevel,
  APPLES_PER_LEVEL, MAX_AUTHORED_LEVEL,
} from '../../../src/games/snake/levels.js';
import { GRID_W, GRID_H } from '../../../src/games/snake/board.js';

describe('parseLayout', () => {
  it('returns set of "x,y" strings for # cells', () => {
    const rows = [
      '##.',
      '.#.',
      '...',
    ];
    const set = parseLayout(rows);
    expect(set.has('0,0')).toBe(true);
    expect(set.has('1,0')).toBe(true);
    expect(set.has('2,0')).toBe(false);
    expect(set.has('1,1')).toBe(true);
    expect(set.size).toBe(3);
  });
});

describe('stepMsForLevel', () => {
  it('starts at 140 ms at level 1', () => {
    expect(stepMsForLevel(1)).toBe(140);
  });

  it('decreases ~8% per level', () => {
    expect(stepMsForLevel(2)).toBeLessThan(140);
    expect(stepMsForLevel(2)).toBeGreaterThan(120);
  });

  it('floors at 60 ms', () => {
    expect(stepMsForLevel(50)).toBe(60);
  });

  it('is monotonically non-increasing', () => {
    let prev = stepMsForLevel(1);
    for (let lvl = 2; lvl <= 30; lvl++) {
      const cur = stepMsForLevel(lvl);
      expect(cur).toBeLessThanOrEqual(prev);
      prev = cur;
    }
  });
});

describe('layoutForLevel', () => {
  it('returns a layout for every level 1..MAX_AUTHORED_LEVEL with grid dimensions', () => {
    for (let lvl = 1; lvl <= MAX_AUTHORED_LEVEL; lvl++) {
      const set = layoutForLevel(lvl);
      for (const k of set) {
        const [xs, ys] = k.split(',');
        const x = Number(xs); const y = Number(ys);
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThan(GRID_W);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThan(GRID_H);
      }
    }
  });

  it('cycles past MAX_AUTHORED_LEVEL', () => {
    const a = layoutForLevel(1);
    const b = layoutForLevel(MAX_AUTHORED_LEVEL + 1);
    expect(b).toEqual(a);
  });
});

describe('APPLES_PER_LEVEL', () => {
  it('is 10', () => {
    expect(APPLES_PER_LEVEL).toBe(10);
  });
});
