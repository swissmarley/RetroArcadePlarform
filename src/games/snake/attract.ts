import type { AttractHandle } from '../../runtime/GameModule.js';
import {
  makeSnake, step, type Snake, type Direction, type Cell,
} from './board.js';
import { layoutForLevel } from './levels.js';
import { drawScene, fitToCanvas, type Scene } from './render.js';
import { makeEffects } from './powerups.js';

const SCRIPT: Array<{ dir: Direction; steps: number }> = [
  { dir: 'right', steps: 5 },
  { dir: 'down',  steps: 3 },
  { dir: 'right', steps: 6 },
  { dir: 'up',    steps: 2 },
  { dir: 'left',  steps: 8 },
  { dir: 'up',    steps: 3 },
  { dir: 'right', steps: 10 },
];

const APPLES: Cell[] = [
  { x: 16, y: 8 },
  { x: 6, y: 5 },
];

const STEP_MS = 160;

export function makeAttract(canvas: HTMLCanvasElement): AttractHandle {
  const obstacles = layoutForLevel(1);
  let snake: Snake = makeSnake(4, 8);
  let scriptIdx = 0;
  let stepsLeft = SCRIPT[0]!.steps;
  let dir: Direction = SCRIPT[0]!.dir;
  let stepAccum = 0;
  let appleIdx = 0;
  let score = 0;

  function advance(): void {
    const targetApple = APPLES[appleIdx];
    const head = snake.segments[0]!;
    const dx = dir === 'right' ? 1 : dir === 'left' ? -1 : 0;
    const dy = dir === 'down' ? 1 : dir === 'up' ? -1 : 0;
    const willGrow = !!targetApple
      && head.x + dx === targetApple.x
      && head.y + dy === targetApple.y;
    snake = step(snake, dir, willGrow);
    if (willGrow) { appleIdx += 1; score += 10; }
    stepsLeft -= 1;
    if (stepsLeft <= 0) {
      scriptIdx = (scriptIdx + 1) % SCRIPT.length;
      const nxt = SCRIPT[scriptIdx]!;
      dir = nxt.dir;
      stepsLeft = nxt.steps;
      if (scriptIdx === 0) {
        snake = makeSnake(4, 8);
        appleIdx = 0;
        score = 0;
      }
    }
  }

  return {
    tick(dtMs: number) {
      stepAccum += dtMs;
      while (stepAccum >= STEP_MS) { stepAccum -= STEP_MS; advance(); }
    },
    render(ctx) {
      ctx.save();
      fitToCanvas(ctx, canvas.width, canvas.height);
      const scene: Scene = {
        snake,
        apple: APPLES[appleIdx] ?? null,
        obstacles,
        powerUp: null,
        effects: makeEffects(),
        score,
        level: 1,
        apples: appleIdx,
      };
      drawScene(ctx, scene);
      ctx.restore();
    },
    teardown() {},
  };
}
