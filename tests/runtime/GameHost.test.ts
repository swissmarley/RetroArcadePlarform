import { describe, it, expect, vi } from 'vitest';
import { GameHost } from '../../src/runtime/GameHost.js';
import type { GameModule, Services } from '../../src/runtime/GameModule.js';

function makeServices(overrides: Partial<Services> = {}): Services {
  return {
    audio: { play: vi.fn(), ambient: vi.fn() },
    scores: { get: () => [], qualifies: () => false, submit: vi.fn() },
    exit: vi.fn(),
    ...overrides,
  } as Services;
}

function makeGame(opts: {
  tickThrows?: boolean;
  mountThrows?: boolean;
} = {}): GameModule {
  return {
    meta: { id: 'fake', title: 'FAKE' },
    mount: vi.fn((host, services) => {
      if (opts.mountThrows) throw new Error('mount-bad');
      return {
        tick: vi.fn(() => {
          if (opts.tickThrows) throw new Error('tick-bad');
        }),
        render: vi.fn(),
        pause: vi.fn(),
        resume: vi.fn(),
        teardown: vi.fn(),
      };
    }),
  };
}

function makeCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 320; c.height = 240;
  return c;
}

describe('GameHost', () => {
  it('mounts game then ticks and renders each frame', () => {
    const canvas = makeCanvas();
    const game = makeGame();
    const services = makeServices();
    const host = new GameHost(canvas);
    const inst = host.mount(game, services)!;
    host.frame(16, { axis: { x: 0, y: 0 }, pressed: new Set(), held: new Set() });
    expect(inst.tick).toHaveBeenCalledTimes(1);
    expect(inst.render).toHaveBeenCalledTimes(1);
  });

  it('teardown is called on unmount', () => {
    const canvas = makeCanvas();
    const game = makeGame();
    const host = new GameHost(canvas);
    const inst = host.mount(game, makeServices())!;
    host.unmount();
    expect(inst.teardown).toHaveBeenCalledOnce();
  });

  it('catches mount throw and returns null', () => {
    const canvas = makeCanvas();
    const game = makeGame({ mountThrows: true });
    const host = new GameHost(canvas);
    const onCrash = vi.fn();
    host.onCrash = onCrash;
    const inst = host.mount(game, makeServices());
    expect(inst).toBeNull();
    expect(onCrash).toHaveBeenCalledOnce();
  });

  it('catches tick throw, calls teardown, and notifies onCrash', () => {
    const canvas = makeCanvas();
    const game = makeGame({ tickThrows: true });
    const host = new GameHost(canvas);
    const onCrash = vi.fn();
    host.onCrash = onCrash;
    const inst = host.mount(game, makeServices())!;
    expect(inst).not.toBeNull();
    host.frame(16, { axis: { x: 0, y: 0 }, pressed: new Set(), held: new Set() });
    expect(inst.teardown).toHaveBeenCalledOnce();
    expect(onCrash).toHaveBeenCalledOnce();
    // a second frame after crash must be a no-op
    host.frame(16, { axis: { x: 0, y: 0 }, pressed: new Set(), held: new Set() });
    expect(inst.tick).toHaveBeenCalledTimes(1); // still 1
  });
});
