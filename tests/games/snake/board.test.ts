import { describe, it, expect } from 'vitest';
import {
  GRID_W, GRID_H, makeSnake, step, opposite, isBlocked,
  randomEmptyCell, type Snake, type Cell,
} from '../../../src/games/snake/board.js';

describe('makeSnake', () => {
  it('returns a 3-segment horizontal snake heading right', () => {
    const s = makeSnake(10, 8);
    expect(s.dir).toBe('right');
    expect(s.segments).toHaveLength(3);
    expect(s.segments[0]).toEqual({ x: 10, y: 8 });
    expect(s.segments[1]).toEqual({ x: 9, y: 8 });
    expect(s.segments[2]).toEqual({ x: 8, y: 8 });
  });
});

describe('opposite', () => {
  it('maps each direction to its opposite', () => {
    expect(opposite('up')).toBe('down');
    expect(opposite('down')).toBe('up');
    expect(opposite('left')).toBe('right');
    expect(opposite('right')).toBe('left');
  });
});

describe('step', () => {
  it('moves head in dir and shifts body, drops tail when not growing', () => {
    const s: Snake = { dir: 'right', segments: [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }] };
    const next = step(s, 'right', false);
    expect(next.segments[0]).toEqual({ x: 6, y: 5 });
    expect(next.segments).toHaveLength(3);
    expect(next.segments[2]).toEqual({ x: 4, y: 5 });
  });

  it('grows when grow=true', () => {
    const s: Snake = { dir: 'right', segments: [{ x: 5, y: 5 }, { x: 4, y: 5 }] };
    const next = step(s, 'right', true);
    expect(next.segments).toHaveLength(3);
    expect(next.segments[0]).toEqual({ x: 6, y: 5 });
  });

  it('rejects 180° reversal', () => {
    const s: Snake = { dir: 'right', segments: [{ x: 5, y: 5 }, { x: 4, y: 5 }] };
    const next = step(s, 'left', false);
    expect(next.dir).toBe('right');
    expect(next.segments[0]).toEqual({ x: 6, y: 5 });
  });
});

describe('isBlocked', () => {
  it('true for out-of-bounds cells', () => {
    expect(isBlocked({ x: -1, y: 0 }, new Set(), [])).toBe(true);
    expect(isBlocked({ x: GRID_W, y: 0 }, new Set(), [])).toBe(true);
    expect(isBlocked({ x: 0, y: -1 }, new Set(), [])).toBe(true);
    expect(isBlocked({ x: 0, y: GRID_H }, new Set(), [])).toBe(true);
  });

  it('true for obstacle cells', () => {
    const obs = new Set(['5,5']);
    expect(isBlocked({ x: 5, y: 5 }, obs, [])).toBe(true);
  });

  it('true for snake-segment cells', () => {
    const segs: Cell[] = [{ x: 2, y: 2 }, { x: 1, y: 2 }];
    expect(isBlocked({ x: 1, y: 2 }, new Set(), segs)).toBe(true);
  });

  it('false for clear cells', () => {
    expect(isBlocked({ x: 3, y: 3 }, new Set(), [])).toBe(false);
  });
});

describe('randomEmptyCell', () => {
  it('never returns a snake or obstacle cell', () => {
    const segs: Cell[] = [];
    for (let x = 0; x < GRID_W; x++) segs.push({ x, y: 0 });
    const obs = new Set<string>();
    for (let x = 0; x < GRID_W; x++) obs.add(`${x},1`);
    let rng = 0;
    const fakeRng = () => { rng = (rng + 0.13) % 1; return rng; };
    for (let i = 0; i < 50; i++) {
      const c = randomEmptyCell(segs, obs, fakeRng);
      expect(c).not.toBeNull();
      if (c) {
        expect(c.y).not.toBe(0);
        expect(c.y).not.toBe(1);
      }
    }
  });

  it('returns null when grid is full', () => {
    const obs = new Set<string>();
    for (let x = 0; x < GRID_W; x++) for (let y = 0; y < GRID_H; y++) obs.add(`${x},${y}`);
    expect(randomEmptyCell([], obs, Math.random)).toBeNull();
  });
});
