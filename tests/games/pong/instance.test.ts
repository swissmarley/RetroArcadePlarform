import { describe, it, expect } from 'vitest';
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

describe('PongInstance — rallying', () => {
  it('player paddle hit increments hits and score and plays paddle-bounce', () => {
    const services = makeServices();
    const inst = pong.mount(makeHost(), services);

    const internal = inst as unknown as {
      __forceRally(b: { x: number; y: number; vx: number; vy: number; speed: number }): void;
      __debug(): { hits: number; score: number; phase: string; paddleL: { y: number } };
    };
    internal.__forceRally({ x: 14, y: 120 - BALL_SIZE / 2, vx: -200, vy: 0, speed: 200 });

    inst.tick(0, frame());
    inst.tick(1000 / 60, frame());

    const state = internal.__debug();
    expect(state.hits).toBe(1);
    expect(state.score).toBe(1);
    expect(state.phase).toBe('rallying');
    expect(services.played).toContain('paddle-bounce');
  });

  it('ball exiting left transitions phase to over', () => {
    const services = makeServices();
    const inst = pong.mount(makeHost(), services);
    const internal = inst as unknown as {
      __forceRally(b: { x: number; y: number; vx: number; vy: number; speed: number }): void;
      __debug(): { phase: string };
    };
    internal.__forceRally({ x: 5, y: 120, vx: -600, vy: 0, speed: 600 });
    inst.tick(1000 / 60, frame());
    expect(internal.__debug().phase).toBe('over');
    expect(services.played).toContain('gameover');
  });

  it('ball exiting right awards +5 ACE and enters aceFlash', () => {
    const services = makeServices();
    const inst = pong.mount(makeHost(), services);
    const internal = inst as unknown as {
      __forceRally(b: { x: number; y: number; vx: number; vy: number; speed: number }): void;
      __debug(): { phase: string; score: number };
      __setCpuWhiff(on: boolean): void;
    };
    internal.__setCpuWhiff(true);
    internal.__forceRally({ x: 315, y: 120, vx: 600, vy: 0, speed: 600 });
    internal.__setCpuWhiff(true); // re-set after __forceRally cleared it
    inst.tick(1000 / 60, frame());
    const dbg = internal.__debug();
    expect(dbg.phase).toBe('aceFlash');
    expect(dbg.score).toBe(5);
  });

  it('CPU paddle tracks ball when ball moves toward it', () => {
    const inst = pong.mount(makeHost(), makeServices());
    const internal = inst as unknown as {
      __forceRally(b: { x: number; y: number; vx: number; vy: number; speed: number }): void;
      __debug(): { paddleR: { y: number } };
    };
    internal.__forceRally({ x: 160, y: 50, vx: 200, vy: 0, speed: 200 });
    const before = internal.__debug().paddleR.y;
    for (let i = 0; i < 30; i++) inst.tick(1000 / 60, frame());
    const after = internal.__debug().paddleR.y;
    expect(after).toBeLessThan(before);
  });
});

describe('PongInstance — phase timing', () => {
  it('exits after GAMEOVER_HOLD_MS in over phase', () => {
    const services = makeServices();
    const inst = pong.mount(makeHost(), services);
    const internal = inst as unknown as {
      __forceRally(b: { x: number; y: number; vx: number; vy: number; speed: number }): void;
    };
    internal.__forceRally({ x: 5, y: 120, vx: -600, vy: 0, speed: 600 });
    inst.tick(1000 / 60, frame());
    expect(services.exitCalls).toEqual([]);
    inst.tick(GAMEOVER_HOLD_MS + 50, frame());
    expect(services.exitCalls).toHaveLength(1);
    expect(services.exitCalls[0]?.reason).toBe('gameover');
  });

  it('after ACE flash re-serves toward player', () => {
    const services = makeServices();
    const inst = pong.mount(makeHost(), services);
    const internal = inst as unknown as {
      __forceRally(b: { x: number; y: number; vx: number; vy: number; speed: number }): void;
      __setCpuWhiff(on: boolean): void;
      __debug(): { phase: string };
    };
    internal.__forceRally({ x: 315, y: 120, vx: 600, vy: 0, speed: 600 });
    internal.__setCpuWhiff(true);
    inst.tick(1000 / 60, frame());
    expect(internal.__debug().phase).toBe('aceFlash');

    inst.tick(700, frame());
    expect(internal.__debug().phase).toBe('serving');
  });
});
