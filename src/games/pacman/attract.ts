import type { AttractHandle } from '../../runtime/GameModule.js';

export function makeAttract(canvas: HTMLCanvasElement): AttractHandle {
  return {
    tick: () => {},
    render: () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#ffe600';
      ctx.font = '14px "Press Start 2P", monospace';
      ctx.fillText('PACMAN', canvas.width / 2 - 40, canvas.height / 2);
    },
    teardown: () => {},
  };
}
