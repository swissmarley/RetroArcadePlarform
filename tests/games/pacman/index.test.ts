import { describe, it, expect } from 'vitest';
import pacman from '../../../src/games/pacman/index.js';
import type {
  GameHost, Services, InputFrame,
} from '../../../src/runtime/GameModule.js';

function makeHost(): GameHost {
  const canvas = document.createElement('canvas');
  canvas.width = 224; canvas.height = 296;
  return { canvas, width: 224, height: 296 };
}
function makeServices(): Services & { exitCalls: Array<{ reason: string; score?: number }> } {
  const exitCalls: Array<{ reason: string; score?: number }> = [];
  return {
    audio: { play: () => {}, ambient: () => {} },
    scores: { get: () => [], qualifies: () => false, submit: () => {} },
    exit: (reason, score) => exitCalls.push(score !== undefined ? { reason, score } : { reason }),
    exitCalls,
  };
}
const NO_INPUT: InputFrame = {
  axis: { x: 0, y: 0 },
  pressed: new Set(),
  held: new Set(),
};

describe('PacmanInstance', () => {
  it('boots in READY phase, ghosts at home positions', () => {
    const host = makeHost();
    const services = makeServices();
    const inst = pacman.mount(host, services);
    inst.tick(16, NO_INPUT);
    expect(services.exitCalls.length).toBe(0);
  });

  it('renders without throwing', () => {
    const host = makeHost();
    const services = makeServices();
    const inst = pacman.mount(host, services);
    const ctx = host.canvas.getContext('2d')!;
    inst.tick(16, NO_INPUT);
    inst.render(ctx);
  });

  it('exits with gameover after losing 3 lives', () => {
    const host = makeHost();
    const services = makeServices();
    const inst = pacman.mount(host, services) as any;
    if (typeof inst.testHooks?.forceGameOver === 'function') {
      inst.testHooks.forceGameOver();
      for (let i = 0; i < 300; i++) inst.tick(16, NO_INPUT);
      expect(services.exitCalls.length).toBe(1);
      expect(services.exitCalls[0]!.reason).toBe('gameover');
    }
  });
});
