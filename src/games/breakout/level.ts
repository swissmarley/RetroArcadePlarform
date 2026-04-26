import type { Brick, Bounds } from './entities.js';

const COLS = 8;
const ROWS = 6;
const ROW_PADDING_TOP = 24;
const SIDE_MARGIN = 8;
const ROW_HEIGHT = 10;
const ROW_GAP = 2;

const ROW_COLORS = [
  '#ff2bd6', '#ff2bd6',  // magenta — 50 pts
  '#ffe600', '#ffe600',  // yellow — 30 pts
  '#00f0ff', '#00f0ff',  // cyan   — 10 pts
];
const ROW_POINTS = [50, 50, 30, 30, 10, 10];

export function buildBricks(bounds: Bounds): Brick[] {
  const usableWidth = bounds.width - SIDE_MARGIN * 2;
  const brickW = usableWidth / COLS;
  const bricks: Brick[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      bricks.push({
        x: SIDE_MARGIN + c * brickW,
        y: ROW_PADDING_TOP + r * (ROW_HEIGHT + ROW_GAP),
        w: brickW - 1,
        h: ROW_HEIGHT,
        hp: 1,
        points: ROW_POINTS[r] ?? 10,
        color: ROW_COLORS[r] ?? '#fff',
      });
    }
  }
  return bricks;
}

export function isClear(bricks: Brick[]): boolean {
  return bricks.length === 0;
}
