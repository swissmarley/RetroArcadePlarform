import { describe, it, expect } from 'vitest';
import donkeykong from '../../../src/games/donkeykong/index.js';
import type {
  GameHost, Services, InputFrame, Action,
} from '../../../src/runtime/GameModule.js';
import { TILE } from '../../../src/games/donkeykong/entities.js';
import { STAGES } from '../../../src/games/donkeykong/stages.js';

const READY_MS = 2000;
const DEATH_MS = 2000;
const GAMEOVER_HOLD_MS = 2500;

function makeHost(): GameHost {
  const canvas = { width: 320, height: 288 } as HTMLCanvasElement;
  return { canvas, width: 320, height: 288 };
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

describe('DonkeyKongInstance', () => {
  it('mounts with ready phase and 3 lives', () => {
    const inst = donkeykong.mount(makeHost(), makeServices());
    const dbg = (inst as unknown as { __debug(): { phase: string; lives: number } }).__debug();
    expect(dbg.phase).toBe('ready');
    expect(dbg.lives).toBe(3);
  });

  it('transitions from ready to playing after READY_MS', () => {
    const inst = donkeykong.mount(makeHost(), makeServices());
    inst.tick(READY_MS + 10, frame());
    const dbg = (inst as unknown as { __debug(): { phase: string } }).__debug();
    expect(dbg.phase).toBe('playing');
  });

  it('mario can walk left/right with axis input', () => {
    const inst = donkeykong.mount(makeHost(), makeServices());
    inst.tick(READY_MS + 10, frame());
    const internal = inst as unknown as {
      __debug(): { mario: { x: number } };
      __setMarioPos(x: number, y: number): void;
    };
    // Place Mario on a girder (row 25 is ground)
    internal.__setMarioPos(14 * TILE + TILE / 2, 25 * TILE);
    const before = internal.__debug().mario.x;
    inst.tick(100, frame({ axis: { x: 1, y: 0 } }));
    const after = internal.__debug().mario.x;
    expect(after).toBeGreaterThan(before);
  });

  it('spawns barrels via DK throw timer', () => {
    const inst = donkeykong.mount(makeHost(), makeServices());
    inst.tick(READY_MS + 10, frame());
    const internal = inst as unknown as { __debug(): { barrelCount: number } };
    // DK throw interval is ~3s at level 1; tick enough to trigger throw start
    inst.tick(3200, frame());
    // Throw animation: phase 0→1 needs timer > 200, then 1→2 needs timer > 300
    inst.tick(500, frame());
    inst.tick(500, frame());
    expect(internal.__debug().barrelCount).toBeGreaterThan(0);
  });

  it('collision with barrel triggers death phase', () => {
    const services = makeServices();
    const inst = donkeykong.mount(makeHost(), services);
    inst.tick(READY_MS + 10, frame());
    const internal = inst as unknown as {
      __debug(): { phase: string };
      __setMarioPos(x: number, y: number): void;
      __spawnBarrel(x: number, y: number): void;
    };
    // Place Mario on ground and spawn a barrel directly on him
    internal.__setMarioPos(14 * TILE + TILE / 2, 25 * TILE);
    internal.__spawnBarrel(14 * TILE + TILE / 2, 25 * TILE);
    inst.tick(16, frame());
    expect(internal.__debug().phase).toBe('dying');
    expect(services.played).toContain('life-lost');
  });

  it('dies then respawns with reduced lives', () => {
    const inst = donkeykong.mount(makeHost(), makeServices());
    inst.tick(READY_MS + 10, frame());
    const internal = inst as unknown as {
      __debug(): { phase: string; lives: number };
      __setMarioPos(x: number, y: number): void;
      __spawnBarrel(x: number, y: number): void;
    };
    internal.__setMarioPos(14 * TILE + TILE / 2, 25 * TILE);
    internal.__spawnBarrel(14 * TILE + TILE / 2, 25 * TILE);
    inst.tick(16, frame()); // hit barrel → dying
    inst.tick(DEATH_MS + 100, frame()); // complete death animation, phase = dead
    inst.tick(16, frame()); // tickDead() decrements lives and sets respawnReady
    const dbg = internal.__debug();
    expect(dbg.lives).toBe(2);
    expect(dbg.phase).toBe('respawnReady');
  });

  it('exits gameover after last life lost', () => {
    const services = makeServices();
    const inst = donkeykong.mount(makeHost(), services);
    inst.tick(READY_MS + 10, frame());
    const internal = inst as unknown as {
      __debug(): { phase: string };
      __setMarioPos(x: number, y: number): void;
      __spawnBarrel(x: number, y: number): void;
      __setLives(n: number): void;
    };
    internal.__setLives(1);
    internal.__setMarioPos(14 * TILE + TILE / 2, 25 * TILE);
    internal.__spawnBarrel(14 * TILE + TILE / 2, 25 * TILE);
    inst.tick(16, frame()); // hit → dying
    inst.tick(DEATH_MS + 100, frame()); // death animation ends → dead
    inst.tick(16, frame()); // tickDead() → over with GAMEOVER_HOLD_MS
    inst.tick(GAMEOVER_HOLD_MS + 100, frame()); // over hold ends → exit
    expect(services.exitCalls.length).toBe(1);
    expect(services.exitCalls[0]?.reason).toBe('gameover');
  });

  it('reaching Pauline triggers stage clear', () => {
    const services = makeServices();
    const inst = donkeykong.mount(makeHost(), services);
    inst.tick(READY_MS + 10, frame());
    const internal = inst as unknown as {
      __debug(): { phase: string; score: number };
      __setMarioPos(x: number, y: number): void;
    };
    const pauline = STAGES[0]!.paulinePos;
    internal.__setMarioPos(pauline.x, pauline.y + 2);
    inst.tick(16, frame());
    const dbg = internal.__debug();
    expect(dbg.phase).toBe('stageClear');
    expect(dbg.score).toBeGreaterThanOrEqual(1000);
    expect(services.played).toContain('highscore');
  });

  it('render does not throw', () => {
    const inst = donkeykong.mount(makeHost(), makeServices());
    const ctx = document.createElement('canvas').getContext('2d');
    if (!ctx) return;
    expect(() => inst.render(ctx)).not.toThrow();
  });
});

describe('DonkeyKong module', () => {
  it('has correct meta', () => {
    expect(donkeykong.meta.id).toBe('donkeykong');
    expect(donkeykong.meta.title).toBe('DONKEY KONG');
  });

  it('attract handle ticks and renders without throwing', () => {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 288;
    const handle = donkeykong.attract!(canvas);
    handle.tick(16);
    const ctx = canvas.getContext('2d')!;
    expect(() => handle.render(ctx)).not.toThrow();
    handle.teardown();
  });
});
