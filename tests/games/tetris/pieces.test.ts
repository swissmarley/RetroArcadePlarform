import { describe, it, expect } from 'vitest';
import { PIECE_KINDS, COLORS, SHAPES, BagRandomizer } from '../../../src/games/tetris/pieces.js';

describe('SHAPES table', () => {
  it('defines 4 rotations for each of 7 kinds', () => {
    for (const k of PIECE_KINDS) {
      expect(SHAPES[k]).toHaveLength(4);
      for (const rot of SHAPES[k]) {
        expect(rot).toHaveLength(4); // each tetromino has 4 cells
        for (const [dx, dy] of rot) {
          expect(Number.isInteger(dx)).toBe(true);
          expect(Number.isInteger(dy)).toBe(true);
        }
      }
    }
  });

  it('O-piece is rotation-invariant (all 4 rots have identical cell sets)', () => {
    const sets = SHAPES.O.map((r) => r.map(([x, y]) => `${x},${y}`).sort().join('|'));
    expect(new Set(sets).size).toBe(1);
  });

  it('every kind has a defined color', () => {
    for (const k of PIECE_KINDS) expect(COLORS[k]).toMatch(/^#[0-9a-fA-F]{6}$/);
  });
});

describe('BagRandomizer', () => {
  it('over 14 pulls, each kind appears exactly twice', () => {
    const bag = new BagRandomizer(() => 0.5);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 14; i++) {
      const k = bag.next();
      counts[k] = (counts[k] ?? 0) + 1;
    }
    for (const k of PIECE_KINDS) expect(counts[k]).toBe(2);
  });

  it('uses injected RNG for shuffle determinism', () => {
    const a = new BagRandomizer(() => 0);
    const b = new BagRandomizer(() => 0);
    const seqA = Array.from({ length: 7 }, () => a.next());
    const seqB = Array.from({ length: 7 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });
});
