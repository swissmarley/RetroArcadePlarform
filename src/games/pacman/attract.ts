import type { AttractHandle } from '../../runtime/GameModule.js';
import { TILE, type Dir } from './entities.js';
import { drawScene, fitToCanvas, type Scene } from './render.js';
import { initialDots, initialPellets, key } from './maze.js';

const DURATION_MS = 6000;
const PAC_Y_TILE = 17;
const ROW_X_START = 22;
const ROW_X_END = 5;

export function makeAttract(canvas: HTMLCanvasElement): AttractHandle {
  let elapsed = 0;
  const dots = initialDots();
  const pellets = initialPellets();
  // Keep only dots in the demo row; clear all others.
  for (const k of Array.from(dots)) {
    const [, ys] = k.split(',');
    if (Number(ys) !== PAC_Y_TILE) dots.delete(k);
  }
  pellets.clear();

  return {
    tick: (dtMs: number) => { elapsed = Math.min(DURATION_MS, elapsed + dtMs); },
    render: (ctx: CanvasRenderingContext2D) => {
      ctx.save();
      fitToCanvas(ctx, canvas.width, canvas.height);

      // Pac walks left along PAC_Y_TILE from ROW_X_START to ROW_X_END.
      const t = Math.min(1, elapsed / 4500);
      const pacTileX = ROW_X_START + (ROW_X_END - ROW_X_START) * t;
      const pacX = pacTileX * TILE + TILE / 2;
      const pacY = PAC_Y_TILE * TILE + TILE / 2;
      // Eat dots up to pacTileX (pac has passed these tiles).
      for (let x = ROW_X_START; x >= Math.floor(pacTileX); x--) {
        dots.delete(key(x, PAC_Y_TILE));
      }

      // Blinky chases 4 tiles behind, then catches up after 4500 ms.
      const blinkyTileX = elapsed < 4500
        ? pacTileX + 4
        : pacTileX + 4 - 4 * Math.min(1, (elapsed - 4500) / 1000);

      const animStep = Math.floor(elapsed / 100) % 4;
      const pacFrame: 'closed' | 'half' | 'open' =
        animStep === 0 ? 'closed' : animStep === 1 ? 'half' : animStep === 2 ? 'open' : 'half';

      const wordmarkAlpha = elapsed > 5000 ? Math.min(1, (elapsed - 5000) / 800) : 0;

      const scene: Scene = {
        pacX,
        pacY,
        pacDir: 'left' as Dir,
        pacFrame,
        pacVisible: true,
        ghosts: [{
          name: 'blinky',
          x: blinkyTileX * TILE + TILE / 2,
          y: pacY,
          dir: 'left' as Dir,
          bodyFrame: (Math.floor(elapsed / 200) % 2) as 0 | 1,
          rendering: 'normal',
          visible: true,
        }],
        dots,
        pellets,
        pelletBlinkOn: false,
        fruit: null,
        score: 0,
        highScore: 0,
        level: 1,
        lives: 3,
        fruitHistory: [],
        overlay: 'none',
        levelClearWhite: false,
        ghostEatPopup: null,
      };
      drawScene(ctx, scene);

      if (wordmarkAlpha > 0) {
        ctx.globalAlpha = wordmarkAlpha;
        ctx.fillStyle = '#ffe600';
        ctx.font = '14px "Press Start 2P", monospace';
        ctx.fillText('PACMAN', canvas.width / 2 - 40, canvas.height / 2);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    },
    teardown: () => {},
  };
}
