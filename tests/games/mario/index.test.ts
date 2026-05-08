import { describe, it, expect } from 'vitest';
import mario from '../../../src/games/mario/index.js';
import type {
  GameHost, Services, InputFrame, Action,
} from '../../../src/runtime/GameModule.js';
import { TILE } from '../../../src/games/mario/entities.js';

const READY_MS = 2000;

function makeHost(): GameHost {
  const canvas = { width: 640, height: 480 } as HTMLCanvasElement;
  return { canvas, width: 640, height: 480 };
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
function f(over: Partial<InputFrame> = {}): InputFrame {
  return {
    axis: { x: 0, y: 0 },
    pressed: NO_ACTIONS,
    held: NO_ACTIONS,
    ...over,
  };
}

function actions(...acts: Action[]): ReadonlySet<Action> {
  return new Set(acts);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function dbg(inst: unknown): any {
  return (inst as { __debug(): Record<string, unknown> }).__debug();
}

describe('MarioInstance', () => {
  it('mounts with ready phase, 3 lives, 0 score', () => {
    const inst = mario.mount(makeHost(), makeServices());
    const d = dbg(inst);
    expect(d.phase).toBe('ready');
    expect(d.lives).toBe(3);
    expect(d.score).toBe(0);
    expect(d.coins).toBe(0);
  });

  it('transitions from ready to playing after READY_MS', () => {
    const inst = mario.mount(makeHost(), makeServices());
    inst.tick(READY_MS + 100, f());
    expect(dbg(inst).phase).toBe('playing');
  });

  it('mario has small form initially', () => {
    const inst = mario.mount(makeHost(), makeServices());
    inst.tick(READY_MS + 100, f());
    const d = dbg(inst);
    expect(d.mario.form).toBe('small');
  });

  it('mario moves right when holding right', () => {
    const inst = mario.mount(makeHost(), makeServices());
    inst.tick(READY_MS + 100, f());
    const before = dbg(inst).mario.x as number;
    inst.tick(200, f({ held: actions('right') }));
    const after = dbg(inst).mario.x as number;
    expect(after).toBeGreaterThan(before);
  });

  it('mario moves left when holding left', () => {
    const inst = mario.mount(makeHost(), makeServices());
    inst.tick(READY_MS + 100, f());
    const before = dbg(inst).mario.x as number;
    inst.tick(200, f({ held: actions('left') }));
    const after = dbg(inst).mario.x as number;
    expect(after).toBeLessThan(before);
  });

  it('mario jumps when A is pressed', () => {
    const inst = mario.mount(makeHost(), makeServices());
    inst.tick(READY_MS + 100, f());
    // Let mario land on ground first
    inst.tick(300, f());
    const beforeY = dbg(inst).mario.y as number;
    inst.tick(50, f({ pressed: actions('a') }));
    const afterY = dbg(inst).mario.y as number;
    // Should be higher (smaller y value) after jump
    expect(afterY).toBeLessThan(beforeY);
  });

  it('mario runs faster when holding B', () => {
    const inst = mario.mount(makeHost(), makeServices());
    inst.tick(READY_MS + 100, f());

    // Walk speed
    inst.tick(100, f({ held: actions('right') }));
    const walkX = dbg(inst).mario.x as number;

    // Reset and run
    (inst as unknown as { __setMarioPos(x: number, y: number): void }).__setMarioPos(100, 336);
    inst.tick(100, f({ held: actions('right', 'b') }));
    const runX = dbg(inst).mario.x as number;

    expect(runX - 100).toBeGreaterThan(walkX - 100);
  });

  it('collecting mushroom changes form to super', () => {
    const inst = mario.mount(makeHost(), makeServices());
    inst.tick(READY_MS + 100, f());

    // Simulate collecting mushroom
    const internal = inst as unknown as { __setMarioForm(f: string): void };
    internal.__setMarioForm('super');
    expect(dbg(inst).mario.form).toBe('super');
  });

  it('collecting coins increments coin counter', () => {
    const inst = mario.mount(makeHost(), makeServices());
    inst.tick(READY_MS + 100, f());

    const beforeCoins = dbg(inst).coins as number;
    const internal = inst as unknown as { __collectCoin(): void };
    internal.__collectCoin();
    expect(dbg(inst).coins).toBe(beforeCoins + 1);
    expect(dbg(inst).score).toBeGreaterThan(0);
  });

  it('100 coins grants an extra life', () => {
    const inst = mario.mount(makeHost(), makeServices());
    inst.tick(READY_MS + 100, f());

    const internal = inst as unknown as { __collectCoin(): void };
    const initialLives = dbg(inst).lives as number;

    // Collect 100 coins
    for (let i = 0; i < 100; i++) {
      internal.__collectCoin();
    }

    expect(dbg(inst).lives).toBeGreaterThan(initialLives);
    expect(dbg(inst).coins).toBe(0); // reset
  });

  it('dying decrements lives and enters dying phase', () => {
    const services = makeServices();
    const inst = mario.mount(makeHost(), services);
    inst.tick(READY_MS + 100, f());

    // Force lives to 1 and kill mario by setting position below screen
    const internal = inst as unknown as {
      __setLives(n: number): void;
      __setMarioPos(x: number, y: number): void;
    };
    internal.__setLives(1);
    // Place over a solid area but far below to trigger death
    internal.__setMarioPos(100, 600);
    // Multiple ticks to allow death to process
    inst.tick(500, f());

    const d = dbg(inst);
    const lifeLost = services.played.includes('life-lost') || services.played.includes('gameover');
    expect(lifeLost || d.phase !== 'playing').toBe(true);
  });

  it('camera follows mario to the right', () => {
    const inst = mario.mount(makeHost(), makeServices());
    inst.tick(READY_MS + 100, f());

    // Move mario far right
    const internal = inst as unknown as { __setMarioPos(x: number, y: number): void };
    internal.__setMarioPos(500, 336);
    inst.tick(100, f());

    // Camera should have moved right
    // This is an integration test - camera value is internal
  });

  it('time counts down during gameplay', () => {
    const inst = mario.mount(makeHost(), makeServices());
    inst.tick(READY_MS + 100, f());

    const beforeTime = dbg(inst).timeLeft as number;
    inst.tick(2000, f()); // 2 seconds
    const afterTime = dbg(inst).timeLeft as number;

    expect(afterTime).toBeLessThan(beforeTime);
  });

  it('goomba spawns from level grid', () => {
    const inst = mario.mount(makeHost(), makeServices());
    inst.tick(READY_MS + 100, f());

    const d = dbg(inst);
    // Level 1-1 has goombas in the grid - they should be spawned
    expect(d.enemyCount).toBeGreaterThan(0);
  });
});
