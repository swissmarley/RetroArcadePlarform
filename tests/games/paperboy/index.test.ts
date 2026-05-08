import { describe, it, expect, vi } from 'vitest';
import type { GameHost as IGameHost, Services, InputFrame } from '../../../src/runtime/GameModule.js';
import paperboy from '../../../src/games/paperboy/index.js';
import { createPaperboy, MAX_PAPERS, READY_MS } from '../../../src/games/paperboy/entities.js';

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

describe('Paperboy GameModule', () => {
  it('has correct meta', () => {
    expect(paperboy.meta.id).toBe('paperboy');
    expect(paperboy.meta.title).toBe('PAPERBOY');
  });

  it('mount returns a GameInstance', () => {
    const host = createMockHost();
    const services = createMockServices();
    const inst = paperboy.mount(host, services);
    expect(inst).toBeDefined();
    expect(typeof inst.tick).toBe('function');
    expect(typeof inst.render).toBe('function');
    inst.teardown();
  });

  it('plays start-game sfx on mount', () => {
    const play = vi.fn();
    const services = createMockServices({ audio: { play, ambient: vi.fn() } });
    const inst = paperboy.mount(createMockHost(), services);
    expect(play).toHaveBeenCalledWith('start-game');
    inst!.teardown();
  });

  it('transitions from ready to playing after READY_MS', () => {
    const host = createMockHost();
    const services = createMockServices();
    const inst = paperboy.mount(host, services);

    inst!.tick(READY_MS + 100, emptyInput());
    inst!.tick(16, emptyInput()); // should be in playing, shouldn't crash

    inst!.teardown();
  });

  it('pauses and resumes', () => {
    const host = createMockHost();
    const services = createMockServices();
    const inst = paperboy.mount(host, services);

    inst!.pause();
    inst!.tick(READY_MS + 100, emptyInput()); // should not advance while paused

    inst!.resume();
    inst!.tick(16, emptyInput());

    inst!.teardown();
  });

  it('has attract mode', () => {
    const canvas = {
      width: 640, height: 480,
      getContext: () => null,
    } as unknown as HTMLCanvasElement;
    expect(typeof paperboy.attract).toBe('function');
    const handle = paperboy.attract!(canvas);
    expect(typeof handle.tick).toBe('function');
    expect(typeof handle.render).toBe('function');
  });
});

describe('PaperboyState', () => {
  it('creates with full papers and alive', () => {
    const pb = createPaperboy();
    expect(pb.papers).toBe(MAX_PAPERS);
    expect(pb.alive).toBe(true);
    expect(pb.speed).toBe(0.8);
  });
});
