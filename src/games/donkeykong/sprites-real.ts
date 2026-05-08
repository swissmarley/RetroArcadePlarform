// Real Donkey Kong arcade sprites loaded from individual PNG / GIF files.
// Animated GIFs (run, hammering, DK idle) animate themselves whenever the
// browser draws them via `ctx.drawImage`, so no per-frame manual stepping is
// needed for those.
//
// Sprites are bundled by Vite as URL imports; load promises are kicked off on
// module import so by the time the player starts a stage the images are
// usually already in memory. Until each image's `complete` flag is true the
// renderer falls back to the procedural sprite.

import marioIdleUrl     from './assets/sprites/DK_Arcade_Mario_Idle_Sprite.png';
import marioRunUrl      from './assets/sprites/DK_Arcade_Mario_Run.gif';
import marioClimbUrl    from './assets/sprites/DK_Arcade_Mario_Climbing.png';
import marioClimbTopUrl from './assets/sprites/DK_Arcade_Mario_After_Climbing_Ladder.png';
import marioJumpUrl     from './assets/sprites/DK_Arcade_Mario_Jumping_Sprite.png';
import marioDeadUrl     from './assets/sprites/DK_Arcade_Mario_Dead.png';
import marioHammerUrl   from './assets/sprites/DK_Arcade_Mario_Hammering_Sprite.gif';
import dkIdleUrl        from './assets/sprites/Dk1.gif';
import dkBarrelUrl      from './assets/sprites/DK_Arcade_Donkey_Kong_Holding_Barrel_Sprite.png';
import dkBlueBarrelUrl  from './assets/sprites/DK_Arcade_Donkey_Kong_Holding_Blue_Barrel.png';
import dkClimbUrl       from './assets/sprites/DK_Arcade_Donkey_Kong_Climbing.png';
import paulineUrl       from './assets/sprites/DK_Arcade_Pauline_Sprite.png';
import hammerUrl        from './assets/sprites/DK_Arcade_Hammer_Sprite.png';
import oilDrumUrl       from './assets/sprites/DK_Arcade_Oil_Drum.png';

export interface RealSprite {
  img: HTMLImageElement;
  w: number; // natural width (set on load)
  h: number;
}

function load(url: string): RealSprite {
  const img = new Image();
  const sprite: RealSprite = { img, w: 0, h: 0 };
  img.addEventListener('load', () => {
    sprite.w = img.naturalWidth;
    sprite.h = img.naturalHeight;
  }, { once: true });
  img.src = url;
  return sprite;
}

export const REAL = {
  marioIdle:     load(marioIdleUrl),
  marioRun:      load(marioRunUrl),
  marioClimb:    load(marioClimbUrl),
  marioClimbTop: load(marioClimbTopUrl),
  marioJump:     load(marioJumpUrl),
  marioDead:     load(marioDeadUrl),
  marioHammer:   load(marioHammerUrl),
  dkIdle:        load(dkIdleUrl),
  dkBarrel:      load(dkBarrelUrl),
  dkBlueBarrel:  load(dkBlueBarrelUrl),
  dkClimb:       load(dkClimbUrl),
  pauline:       load(paulineUrl),
  hammer:        load(hammerUrl),
  oilDrum:       load(oilDrumUrl),
};

/** True iff the sprite has finished loading and has non-zero dimensions. */
export function ready(s: RealSprite): boolean {
  return s.img.complete && s.w > 0 && s.h > 0;
}

/**
 * Blit a real sprite centered on (cx, cy). Used for entities whose anchor is
 * the sprite's center (DK, Pauline at her platform, oil drum, hammer pickup).
 */
export function blitRealCenter(
  ctx: CanvasRenderingContext2D,
  s: RealSprite,
  cx: number,
  cy: number,
  flipH = false,
): void {
  if (!ready(s)) return;
  const dx = Math.floor(cx - s.w / 2);
  const dy = Math.floor(cy - s.h / 2);
  if (flipH) {
    ctx.save();
    ctx.translate(dx + s.w, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(s.img, 0, 0);
    ctx.restore();
  } else {
    ctx.drawImage(s.img, dx, dy);
  }
}

/**
 * Blit a real sprite by its feet position. The sprite's bottom edge sits at
 * feetY and it is horizontally centered on feetX. Used for any character
 * whose collision anchor is at the feet (Mario, DK, Pauline, barrels).
 */
export function blitRealFeet(
  ctx: CanvasRenderingContext2D,
  s: RealSprite,
  feetX: number,
  feetY: number,
  flipH = false,
): void {
  if (!ready(s)) return;
  const dx = Math.floor(feetX - s.w / 2);
  const dy = Math.floor(feetY - s.h);
  if (flipH) {
    ctx.save();
    ctx.translate(dx + s.w, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(s.img, 0, 0);
    ctx.restore();
  } else {
    ctx.drawImage(s.img, dx, dy);
  }
}
