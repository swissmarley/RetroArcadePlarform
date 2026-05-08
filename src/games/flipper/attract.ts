import type { AttractHandle } from '../../runtime/GameModule.js';
import { createInitialState, CANVAS_W, type GameState } from './entities.js';
import { renderScene } from './render.js';
import { advanceFrame, type ResolvedInput } from './index.js';

interface InputEvent { tMs: number; input: Partial<ResolvedInput> }

const TRACK: InputEvent[] = [
  { tMs:    0, input: { plunger: true } },
  { tMs: 1000, input: { plunger: false } },
  { tMs: 2000, input: { left: true } },
  { tMs: 2120, input: { left: false } },
  { tMs: 3500, input: { right: true } },
  { tMs: 3620, input: { right: false } },
  { tMs: 5500, input: { left: true } },
  { tMs: 5620, input: { left: false } },
  { tMs: 8000, input: { right: true } },
  { tMs: 8200, input: { right: false } },
  { tMs:11000, input: { plunger: true } },
  { tMs:11800, input: { plunger: false } },
  { tMs:14000, input: { left: true } },
  { tMs:14150, input: { left: false } },
  { tMs:17000, input: { right: true } },
  { tMs:17200, input: { right: false } },
];
const LOOP_MS = 25000;

const DEFAULT_INPUT: ResolvedInput = {
  left: false, right: false, plunger: false, nudge: 'none', start: false,
};

export function makeAttract(_canvas: HTMLCanvasElement): AttractHandle {
  let state: GameState = createInitialState(0);
  let elapsed = 0;
  let trackIdx = 0;
  let current: ResolvedInput = { ...DEFAULT_INPUT };

  return {
    tick(dtMs: number) {
      elapsed += dtMs;
      if (elapsed >= LOOP_MS) {
        state = createInitialState(0);
        elapsed = 0;
        trackIdx = 0;
        current = { ...DEFAULT_INPUT };
      }
      while (trackIdx < TRACK.length && TRACK[trackIdx]!.tMs <= elapsed) {
        current = { ...current, ...TRACK[trackIdx]!.input };
        trackIdx++;
      }
      advanceFrame(state, dtMs, current);
      state.sfxQueue.length = 0;
    },
    render(ctx: CanvasRenderingContext2D) {
      renderScene(ctx, state);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(0, 0, CANVAS_W, 56);
      ctx.fillStyle = '#FF2A6D';
      ctx.font = '20px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('FLIPPER', CANVAS_W / 2, 36);
      ctx.textAlign = 'start';
    },
    teardown() {},
  };
}
