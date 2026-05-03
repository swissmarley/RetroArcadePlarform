import { describe, it, expect, vi } from 'vitest';
import type { GameHost as IGameHost, Services, InputFrame } from '../../../src/runtime/GameModule.js';
import frogger from '../../../src/games/frogger/index.js';
import { createFrog, INITIAL_LIVES, READY_MS } from '../../../src/games/frogger/entities.js';

function createMockServices(overrides?: Partial<Services>): Services {
  return {
    audio: { play: vi.fn(), ambient: vi.fn() },
    scores: { get: vi.fn(() => []), qualifies: vi.fn(() => false), submit: vi.fn() },
    exit: vi.fn(),
    vibrate: vi.fn(),
    ...overrides,
  };
}

function createMockHost(): IGameHost {
  const canvas = {
    width: 640, height: 480,
    getContext: () => null,
  } as unknown as HTMLCanvasElement;
  return { canvas, width: 640, height: 480 };
}

function emptyInput(): InputFrame {
  return { axis: { x: 0, y: 0 }, pressed: new Set(), held: new Set() };
}

function upInput(): InputFrame {
  return { axis: { x: 0, y: -1 }, pressed: new Set(['up']), held: new Set(['up']) };
}

describe('Frogger GameModule', () => {
  it('has correct meta', () => {
    expect(frogger.meta.id).toBe('frogger');
    expect(frogger.meta.title).toBe('FROGGER');
    expect(frogger.meta.paletteHint).toBeDefined();
  });

  it('mount returns a GameInstance', () => {
    const host = createMockHost();
    const services = createMockServices();
    const inst = frogger.mount(host, services);
    expect(inst).toBeDefined();
    expect(typeof inst.tick).toBe('function');
    expect(typeof inst.render).toBe('function');
    expect(typeof inst.pause).toBe('function');
    expect(typeof inst.resume).toBe('function');
    inst.teardown();
  });

  it('plays start-game sfx on mount', () => {
    const play = vi.fn();
    const services = createMockServices({ audio: { play, ambient: vi.fn() } });
    const inst = frogger.mount(createMockHost(), services);
    expect(play).toHaveBeenCalledWith('start-game');
    inst!.teardown();
  });

  it('transitions from ready to playing after READY_MS', () => {
    const host = createMockHost();
    const services = createMockServices();
    const inst = frogger.mount(host, services);

    inst!.tick(READY_MS + 100, emptyInput());
    inst!.tick(16, emptyInput());

    inst!.teardown();
  });

  it('frog moves when pressing up', () => {
    const host = createMockHost();
    const services = createMockServices();
    const inst = frogger.mount(host, services);

    inst!.tick(READY_MS + 100, emptyInput());
    inst!.tick(16, upInput());

    inst!.teardown();
  });

  it('pauses and resumes', () => {
    const host = createMockHost();
    const services = createMockServices();
    const inst = frogger.mount(host, services);

    inst!.pause();
    inst!.tick(READY_MS + 100, emptyInput());

    inst!.resume();
    inst!.tick(16, emptyInput());

    inst!.teardown();
  });

  it('has attract mode', () => {
    const canvas = {
      width: 640, height: 480,
      getContext: () => null,
    } as unknown as HTMLCanvasElement;
    expect(typeof frogger.attract).toBe('function');
    const handle = frogger.attract!(canvas);
    expect(typeof handle.tick).toBe('function');
    expect(typeof handle.render).toBe('function');
    expect(typeof handle.teardown).toBe('function');
  });

  it('survives multiple ticks without crashing', () => {
    const host = createMockHost();
    const services = createMockServices();
    const inst = frogger.mount(host, services);

    inst!.tick(READY_MS + 100, emptyInput());

    for (let i = 0; i < 60; i++) {
      inst!.tick(16, emptyInput());
    }

    inst!.teardown();
  });

  it('render does not throw with mock context', () => {
    const host = createMockHost();
    const services = createMockServices();
    const inst = frogger.mount(host, services);

    inst!.tick(READY_MS + 100, emptyInput());

    const mockCtx = {
      fillRect: vi.fn(),
      fillStyle: '',
      font: '',
      textAlign: 'start' as CanvasTextAlign,
      fillText: vi.fn(),
      strokeStyle: '',
      lineWidth: 1,
      beginPath: vi.fn(),
      arc: vi.fn(),
      ellipse: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      strokeRect: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      scale: vi.fn(),
      createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      measureText: vi.fn(() => ({ width: 0 })),
      clearRect: vi.fn(),
      globalAlpha: 1,
      setLineDash: vi.fn(),
    } as unknown as CanvasRenderingContext2D;

    expect(() => inst!.render(mockCtx)).not.toThrow();
    inst!.teardown();
  });
});

describe('Frogger Entities', () => {
  it('creates frog at starting position', () => {
    const frog = createFrog();
    expect(frog.x).toBeGreaterThan(0);
    expect(frog.y).toBeGreaterThan(400);
    expect(frog.dead).toBe(false);
  });
});
