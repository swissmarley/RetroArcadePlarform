import { describe, it, expect } from 'vitest';
import {
  BOARD_W, BOARD_H, makeBoard,
  collides, lockPiece, findFullRows, clearRows, ghostY,
  type Piece,
} from '../../../src/games/tetris/board.js';

const piece = (overrides: Partial<Piece>): Piece => ({
  kind: 'T', rot: 0, x: 3, y: 0, ...overrides,
});

describe('makeBoard', () => {
  it('returns 20 rows × 10 cols of nulls', () => {
    const b = makeBoard();
    expect(b).toHaveLength(BOARD_H);
    for (const row of b) {
      expect(row).toHaveLength(BOARD_W);
      expect(row.every((c) => c === null)).toBe(true);
    }
  });
});

describe('collides', () => {
  it('false for piece in empty board within bounds', () => {
    expect(collides(makeBoard(), piece({}))).toBe(false);
  });

  it('true when piece sticks past left wall', () => {
    expect(collides(makeBoard(), piece({ x: -1 }))).toBe(true);
  });

  it('true when piece sticks past right wall', () => {
    expect(collides(makeBoard(), piece({ x: BOARD_W - 1 }))).toBe(true);
  });

  it('true when piece sticks past floor', () => {
    expect(collides(makeBoard(), piece({ y: BOARD_H - 1 }))).toBe(true);
  });

  it('true when piece overlaps a locked cell', () => {
    const b = makeBoard();
    b[1]![4] = 'I';
    // T-piece rot 0 has a cell at (1,1) -> board (x+1, y+1) = (4, 1) when x=3, y=0
    expect(collides(b, piece({ kind: 'T', rot: 0, x: 3, y: 0 }))).toBe(true);
  });
});

describe('lockPiece', () => {
  it('writes the piece kind into all 4 cells', () => {
    const b = makeBoard();
    lockPiece(b, piece({ kind: 'T', rot: 0, x: 3, y: 0 }));
    // T rot 0 cells: (1,0),(0,1),(1,1),(2,1) → board (4,0),(3,1),(4,1),(5,1)
    expect(b[0]![4]).toBe('T');
    expect(b[1]![3]).toBe('T');
    expect(b[1]![4]).toBe('T');
    expect(b[1]![5]).toBe('T');
  });
});

describe('findFullRows', () => {
  it('returns indices of fully filled rows', () => {
    const b = makeBoard();
    for (let x = 0; x < BOARD_W; x++) { b[19]![x] = 'I'; b[17]![x] = 'I'; }
    expect(findFullRows(b).sort()).toEqual([17, 19]);
  });

  it('empty when no row is full', () => {
    expect(findFullRows(makeBoard())).toEqual([]);
  });
});

describe('clearRows', () => {
  it('removes given rows and prepends empty rows on top', () => {
    const b = makeBoard();
    b[19]![0] = 'I'; // marker on bottom row
    b[18]![0] = 'O'; // marker on row above
    for (let x = 0; x < BOARD_W; x++) b[17]![x] = 'T'; // full row at 17
    clearRows(b, [17]);
    // 'O' marker stays at row 18, 'I' at row 19 (unchanged)
    expect(b[18]![0]).toBe('O');
    expect(b[19]![0]).toBe('I');
    // top row is empty
    expect(b[0]!.every((c) => c === null)).toBe(true);
    // overall row count preserved
    expect(b).toHaveLength(BOARD_H);
  });

  it('handles multi-row clear, preserving column order above the cleared rows', () => {
    const b = makeBoard();
    b[15]![3] = 'J'; // marker
    for (let x = 0; x < BOARD_W; x++) { b[18]![x] = 'I'; b[19]![x] = 'I'; }
    clearRows(b, [18, 19]);
    // marker shifts down by 2 rows
    expect(b[17]![3]).toBe('J');
    expect(b[15]![3]).toBe(null);
  });
});

describe('ghostY', () => {
  it('returns the y where the piece would lock by gravity', () => {
    const b = makeBoard();
    // T at top, no obstacles → should fall until just above floor.
    // T rot 0 has max dy = 1, so the lowest y where (y + 1) < BOARD_H is y = BOARD_H - 2.
    expect(ghostY(b, piece({ kind: 'T', rot: 0, x: 3, y: 0 }))).toBe(BOARD_H - 2);
  });

  it('stops on top of a locked column', () => {
    const b = makeBoard();
    b[10]![4] = 'I';
    // T rot 0 has a cell at (1,1); with x=3 the col-4 cell is at y+1.
    // So y+1 must be < 10, i.e., y <= 8 — ghostY = 8.
    expect(ghostY(b, piece({ kind: 'T', rot: 0, x: 3, y: 0 }))).toBe(8);
  });
});
