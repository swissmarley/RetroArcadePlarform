import type { AttractHandle } from '../../runtime/GameModule.js';

export function makeAttract(_canvas: HTMLCanvasElement): AttractHandle {
  return {
    tick: () => {},
    render: () => {},
    teardown: () => {},
  };
}
