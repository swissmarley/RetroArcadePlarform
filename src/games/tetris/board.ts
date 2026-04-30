import { SHAPES, type PieceKind } from './pieces.js';

export const BOARD_W = 10;
export const BOARD_H = 20;

export type Cell = PieceKind | null;
export type Board = Cell[][];

export interface Piece {
  kind: PieceKind;
  rot: 0 | 1 | 2 | 3;
  x: number;
  y: number;
}

export function makeBoard(): Board {
  const b: Board = [];
  for (let r = 0; r < BOARD_H; r++) {
    const row: Cell[] = [];
    for (let c = 0; c < BOARD_W; c++) row.push(null);
    b.push(row);
  }
  return b;
}

function cellsOf(p: Piece): Array<[number, number]> {
  const offsets = SHAPES[p.kind][p.rot]!;
  const out: Array<[number, number]> = [];
  for (const [dx, dy] of offsets) out.push([p.x + dx, p.y + dy]);
  return out;
}

export function collides(board: Board, p: Piece): boolean {
  for (const [x, y] of cellsOf(p)) {
    if (x < 0 || x >= BOARD_W || y < 0 || y >= BOARD_H) return true;
    if (board[y]![x] !== null) return true;
  }
  return false;
}

export function lockPiece(board: Board, p: Piece): void {
  for (const [x, y] of cellsOf(p)) {
    if (y >= 0 && y < BOARD_H && x >= 0 && x < BOARD_W) {
      board[y]![x] = p.kind;
    }
  }
}

export function findFullRows(board: Board): number[] {
  const out: number[] = [];
  for (let r = 0; r < BOARD_H; r++) {
    if (board[r]!.every((c) => c !== null)) out.push(r);
  }
  return out;
}

export function clearRows(board: Board, rows: number[]): void {
  if (rows.length === 0) return;
  const toClear = new Set(rows);
  // Build new board: keep rows not in toClear, then prepend empties.
  const kept: Cell[][] = [];
  for (let r = 0; r < BOARD_H; r++) {
    if (!toClear.has(r)) kept.push(board[r]!);
  }
  const empties: Cell[][] = [];
  for (let i = 0; i < rows.length; i++) {
    const row: Cell[] = [];
    for (let c = 0; c < BOARD_W; c++) row.push(null);
    empties.push(row);
  }
  const next = empties.concat(kept);
  // mutate in place to keep external refs stable
  for (let r = 0; r < BOARD_H; r++) board[r] = next[r]!;
}

export function ghostY(board: Board, p: Piece): number {
  let y = p.y;
  while (!collides(board, { ...p, y: y + 1 })) y++;
  return y;
}
