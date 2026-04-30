import { describe, it, expect, vi } from 'vitest';
import pong from '../../../src/games/pong/index.js';
import type {
  GameHost, Services, InputFrame, Action,
} from '../../../src/runtime/GameModule.js';
import {
  PADDLE_X_LEFT, PADDLE_X_RIGHT, COURT_TOP, COURT_BOTTOM,
  PADDLE_H, BALL_SIZE, SERVE_COUNTDOWN_MS, BALL_BASE_SPEED, GAMEOVER_HOLD_MS,
} from '../../../src/games/pong/entities.js';

function makeHost(): GameHost {
  const canvas = { width: 320, height: 240 } as HTMLCanvasElement;
  return { canvas, width: 320, height: 240 };
}

function makeServices(): Services & {
  played: string[];
  exitCalls: Array<{ reason: 'quit' | 'gameover'; finalScore?: number }>;
} {
  const played: string[] = [];
  const exitCalls: Array<{ reason: 'quit' | 'gameover'; finalScore?: number }> = [];
  return {
    audio: {
      play: (n) => { played.push(n); },
      ambient: () => {},
    },
    scores: {
      get: () => [],
      qualifies: () => false,
      submit: () => {},
    },
    exit: (reason, finalScore) => {
      exitCalls.push(finalScore === undefined ? { reason } : { reason, finalScore });
    },
    played,
    exitCalls,
  };
}

const NO_ACTIONS: ReadonlySet<Action> = new Set();
function frame(over: Partial<InputFrame> = {}): InputFrame {
  return {
    axis: { x: 0, y: 0 },
    pressed: NO_ACTIONS,
    held: NO_ACTIONS,
    ...over,
  };
}

describe('PongInstance — serve phase', () => {
  it('starts in serving phase with ball pinned at center and zero velocity', () => {
    const inst = pong.mount(makeHost(), makeServices());
    const state = (inst as unknown as { __debug(): { phase: string; ball: { x: number; y: number; vx: number; vy: number } } }).__debug();
    expect(state.phase).toBe('serving');
    expect(state.ball.x).toBeCloseTo(160, 3);
    expect(state.ball.y).toBeCloseTo(120, 3);
    expect(state.ball.vx).toBe(0);
    expect(state.ball.vy).toBe(0);
  });

  it('player paddle can move during serve countdown', () => {
    const inst = pong.mount(makeHost(), makeServices());
    inst.tick(100, frame({ held: new Set<Action>(['down']) }));
    const state = (inst as unknown as { __debug(): { paddleL: { y: number } } }).__debug();
    expect(state.paddleL.y).toBeGreaterThan(COURT_TOP);
    expect(state.paddleL.y).toBeGreaterThan((240 - PADDLE_H) / 2); // moved down
  });

  it('analog axis.y takes precedence over digital up/down', () => {
    const inst = pong.mount(makeHost(), makeServices());
    inst.tick(100, frame({ held: new Set<Action>(['down']), axis: { x: 0, y: -1 } }));
    const state = (inst as unknown as { __debug(): { paddleL: { y: number } } }).__debug();
    // axis.y = -1 means "up" → y decreased
    expect(state.paddleL.y).toBeLessThan((240 - PADDLE_H) / 2);
  });

  it('transitions to rallying after SERVE_COUNTDOWN_MS', () => {
    const inst = pong.mount(makeHost(), makeServices());
    inst.tick(SERVE_COUNTDOWN_MS + 1, frame());
    const state = (inst as unknown as { __debug(): { phase: string; ball: { vx: number; speed: number } } }).__debug();
    expect(state.phase).toBe('rallying');
    expect(Math.abs(state.ball.vx)).toBeGreaterThan(0);
    expect(state.ball.speed).toBeCloseTo(BALL_BASE_SPEED, 3);
  });
});
