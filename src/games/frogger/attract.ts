import type { AttractHandle } from '../../runtime/GameModule.js';

export function makeAttract(_canvas: HTMLCanvasElement): AttractHandle {
  return {
    tick: (_dtMs: number) => {},
    render: (_ctx: CanvasRenderingContext2D) => {},
    teardown: () => {},
  };
}
