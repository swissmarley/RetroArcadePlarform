// Programmatic (code-drawn) sprites for Donkey Kong.
// Each sprite is pre-rendered to an offscreen canvas so we can blit efficiently.
// This avoids dependency on correct PNG sprite-sheet coordinates.

const S = 2; // scale factor for crisp pixel art

export interface ProgSprite {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
}

const cache = new Map<string, ProgSprite>();

function makeSprite(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void): ProgSprite {
  const c = document.createElement('canvas');
  c.width = w * S;
  c.height = h * S;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.scale(S, S);
  draw(ctx, S);
  return { canvas: c, w: w * S, h: h * S };
}

function cached(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void): ProgSprite {
  const existing = cache.get(key);
  if (existing) return existing;
  const sprite = makeSprite(w, h, draw);
  cache.set(key, sprite);
  return sprite;
}

// Blit a programmatic sprite at its natural size (feet positioning).
export function blitProgFeet(
  ctx: CanvasRenderingContext2D,
  sprite: ProgSprite,
  feetX: number,
  feetY: number,
  flipH = false,
): void {
  ctx.save();
  const dx = Math.floor(feetX - sprite.w / 2);
  const dy = Math.floor(feetY - sprite.h);
  if (flipH) {
    ctx.translate(dx + sprite.w, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(sprite.canvas, 0, 0);
  } else {
    ctx.drawImage(sprite.canvas, dx, dy);
  }
  ctx.restore();
}

export function blitProgCenter(
  ctx: CanvasRenderingContext2D,
  sprite: ProgSprite,
  cx: number,
  cy: number,
): void {
  ctx.drawImage(sprite.canvas, Math.floor(cx - sprite.w / 2), Math.floor(cy - sprite.h / 2));
}

// ═══════════════════════════════════════════════════════════════════════════════
// MARIO — 10x14 native
// ═══════════════════════════════════════════════════════════════════════════════

function drawMarioBody(ctx: CanvasRenderingContext2D, _s: number, frame: string): void {
  const red = '#d82800';
  const skin = '#fca044';
  const blue = '#0000a8';
  const brown = '#885800';

  // Hat
  ctx.fillStyle = red;
  ctx.fillRect(2, 0, 8, 3);

  // Face
  ctx.fillStyle = skin;
  ctx.fillRect(2, 3, 8, 3);

  // Eye
  ctx.fillStyle = '#000';
  ctx.fillRect(7, 3, 2, 1);

  // Body/overalls
  ctx.fillStyle = blue;
  ctx.fillRect(3, 6, 6, 4);

  // Arms vary by frame
  ctx.fillStyle = skin;
  if (frame === 'walk1' || frame === 'climb1') {
    ctx.fillRect(0, 6, 3, 2); // left arm out
    ctx.fillRect(9, 6, 3, 2); // right arm out
  } else if (frame === 'walk2' || frame === 'climb2') {
    ctx.fillRect(1, 5, 2, 3); // left arm up
    ctx.fillRect(9, 7, 3, 2); // right arm down
  } else if (frame === 'jump') {
    ctx.fillRect(1, 5, 2, 2); // arms up
    ctx.fillRect(9, 5, 2, 2);
  } else if (frame === 'hammer1') {
    ctx.fillRect(8, 3, 2, 5); // right arm up holding hammer
    ctx.fillRect(10, 0, 4, 3); // hammer head
    ctx.fillStyle = brown;
    ctx.fillRect(8, 0, 2, 4); // hammer handle
  } else if (frame === 'hammer2') {
    ctx.fillRect(8, 4, 2, 5);
    ctx.fillRect(10, 1, 4, 3);
    ctx.fillStyle = brown;
    ctx.fillRect(8, 1, 2, 4);
  } else if (frame === 'death') {
    ctx.fillRect(1, 5, 2, 3);
    ctx.fillRect(9, 5, 2, 3);
    // X eyes
    ctx.fillStyle = '#000';
    ctx.fillRect(4, 3, 2, 2);
    ctx.fillRect(8, 3, 2, 2);
  } else {
    // idle
    ctx.fillRect(2, 6, 2, 3);
    ctx.fillRect(8, 6, 2, 3);
  }

  // Legs
  ctx.fillStyle = blue;
  if (frame === 'walk1' || frame === 'climb2') {
    ctx.fillRect(3, 10, 3, 4);
    ctx.fillRect(7, 10, 3, 4);
  } else if (frame === 'walk2' || frame === 'climb1') {
    ctx.fillRect(2, 10, 3, 4);
    ctx.fillRect(8, 10, 3, 4);
  } else if (frame === 'jump') {
    ctx.fillRect(3, 10, 2, 3);
    ctx.fillRect(8, 10, 2, 3);
  } else {
    // idle / hammer / death — legs together
    ctx.fillRect(3, 10, 3, 4);
    ctx.fillRect(6, 10, 3, 4);
  }

  // Shoes
  ctx.fillStyle = brown;
  if (frame === 'walk1' || frame === 'climb2') {
    ctx.fillRect(3, 13, 3, 1);
    ctx.fillRect(7, 13, 3, 1);
  } else if (frame === 'walk2' || frame === 'climb1') {
    ctx.fillRect(2, 13, 3, 1);
    ctx.fillRect(8, 13, 3, 1);
  } else if (frame === 'jump') {
    ctx.fillRect(3, 12, 2, 1);
    ctx.fillRect(8, 12, 2, 1);
  } else {
    ctx.fillRect(3, 13, 3, 1);
    ctx.fillRect(6, 13, 3, 1);
  }
}

export const MARIO_PROG = {
  walk: [
    cached('mario-walk-0', 12, 14, (ctx, s) => drawMarioBody(ctx, s, 'walk1')),
    cached('mario-walk-1', 12, 14, (ctx, s) => drawMarioBody(ctx, s, 'walk2')),
    cached('mario-walk-2', 12, 14, (ctx, s) => drawMarioBody(ctx, s, 'walk1')),
    cached('mario-walk-3', 12, 14, (ctx, s) => drawMarioBody(ctx, s, 'walk2')),
  ],
  climb: [
    cached('mario-climb-0', 12, 14, (ctx, s) => drawMarioBody(ctx, s, 'climb1')),
    cached('mario-climb-1', 12, 14, (ctx, s) => drawMarioBody(ctx, s, 'climb2')),
  ],
  jump:    cached('mario-jump',    12, 14, (ctx, s) => drawMarioBody(ctx, s, 'jump')),
  hammer: [
    cached('mario-hammer-0', 14, 14, (ctx, s) => drawMarioBody(ctx, s, 'hammer1')),
    cached('mario-hammer-1', 14, 14, (ctx, s) => drawMarioBody(ctx, s, 'hammer2')),
  ],
  death:   cached('mario-death',   12, 14, (ctx, s) => drawMarioBody(ctx, s, 'death')),
  idle:    cached('mario-idle',    12, 14, (ctx, s) => drawMarioBody(ctx, s, 'idle')),
};

// ═══════════════════════════════════════════════════════════════════════════════
// DONKEY KONG — 32x28 native
// ═══════════════════════════════════════════════════════════════════════════════

function drawDK(ctx: CanvasRenderingContext2D, frame: string): void {
  const brown = '#6b3300';
  const darkBrown = '#4a2200';
  const skin = '#c8844c';
  const white = '#ffffff';
  const red = '#d82800';

  // Body
  ctx.fillStyle = brown;
  ctx.fillRect(7, 12, 18, 14);

  // Legs
  ctx.fillStyle = darkBrown;
  ctx.fillRect(9, 26, 6, 4);
  ctx.fillRect(18, 26, 6, 4);

  // Head
  ctx.fillStyle = brown;
  ctx.fillRect(7, 0, 18, 14);

  // Face area
  ctx.fillStyle = skin;
  ctx.fillRect(10, 4, 12, 8);

  // Eyes
  ctx.fillStyle = white;
  ctx.fillRect(12, 6, 3, 3);
  ctx.fillRect(17, 6, 3, 3);
  ctx.fillStyle = '#000';
  ctx.fillRect(13, 7, 1, 1);
  ctx.fillRect(18, 7, 1, 1);

  // Mouth
  ctx.fillStyle = red;
  ctx.fillRect(14, 10, 4, 2);

  if (frame === 'throw1' || frame === 'throw2') {
    // Arms raised to throw
    ctx.fillStyle = brown;
    ctx.fillRect(0, 10, 7, 6);  // left arm back
    ctx.fillRect(25, 8, 7, 6);  // right arm forward with barrel
    // Barrel in hand
    ctx.fillStyle = '#a05020';
    ctx.fillRect(26, 2, 8, 8);
    ctx.fillStyle = '#703810';
    ctx.fillRect(27, 3, 6, 1);
    ctx.fillRect(27, 6, 6, 1);
  } else if (frame === 'idle2') {
    // Chest beating
    ctx.fillStyle = brown;
    ctx.fillRect(4, 11, 5, 6);
    ctx.fillRect(23, 11, 5, 6);
  } else {
    // idle1 — arms at sides
    ctx.fillStyle = brown;
    ctx.fillRect(5, 14, 4, 8);
    ctx.fillRect(23, 14, 4, 8);
  }
}

export const DK_PROG = {
  idle1:  cached('dk-idle1',  32, 30, (ctx) => drawDK(ctx, 'idle1')),
  idle2:  cached('dk-idle2',  32, 30, (ctx) => drawDK(ctx, 'idle2')),
  throw1: cached('dk-throw1', 32, 30, (ctx) => drawDK(ctx, 'throw1')),
  throw2: cached('dk-throw2', 32, 30, (ctx) => drawDK(ctx, 'throw2')),
};

// ═══════════════════════════════════════════════════════════════════════════════
// BARREL — 10x10
// ═══════════════════════════════════════════════════════════════════════════════

function drawBarrel(ctx: CanvasRenderingContext2D, frame: number): void {
  const barrelColor = '#b86020';
  const rimColor = '#703810';
  const highlightColor = '#d08040';

  ctx.fillStyle = barrelColor;
  ctx.fillRect(1, 1, 8, 8);
  ctx.fillStyle = rimColor;
  ctx.fillRect(1, 1, 8, 1);
  ctx.fillRect(1, 8, 8, 1);

  // Rotating highlight band
  const bandOffset = frame % 4;
  ctx.fillStyle = highlightColor;
  if (bandOffset === 0) ctx.fillRect(1, 4, 8, 1);
  else if (bandOffset === 1) ctx.fillRect(3, 2, 4, 6);
  else if (bandOffset === 2) ctx.fillRect(1, 5, 8, 1);
  else ctx.fillRect(3, 1, 4, 1);
}

export const BARREL_PROG = [
  cached('barrel-0', 10, 10, (ctx) => drawBarrel(ctx, 0)),
  cached('barrel-1', 10, 10, (ctx) => drawBarrel(ctx, 1)),
  cached('barrel-2', 10, 10, (ctx) => drawBarrel(ctx, 2)),
  cached('barrel-3', 10, 10, (ctx) => drawBarrel(ctx, 3)),
];

// ═══════════════════════════════════════════════════════════════════════════════
// FIREBALL — 10x12
// ═══════════════════════════════════════════════════════════════════════════════

function drawFireball(ctx: CanvasRenderingContext2D, frame: number): void {
  const orange = '#f89820';
  const yellow = '#f8d800';
  const red = '#e04010';

  ctx.fillStyle = red;
  ctx.fillRect(4, 10, 2, 2);
  ctx.fillStyle = orange;
  ctx.fillRect(3, 5, 4, 6);
  ctx.fillRect(2, 3, 6, 3);
  ctx.fillStyle = yellow;
  ctx.fillRect(3, 1, 4, 3);
  ctx.fillRect(4, 0, 2, 2);

  if (frame % 2 === 0) {
    ctx.fillRect(3, 2, 4, 1);
  }
}

export const FIREBALL_PROG = [
  cached('fireball-0', 10, 12, (ctx) => drawFireball(ctx, 0)),
  cached('fireball-1', 10, 12, (ctx) => drawFireball(ctx, 1)),
];

// ═══════════════════════════════════════════════════════════════════════════════
// PAULINE — 12x22
// ═══════════════════════════════════════════════════════════════════════════════

function drawPauline(ctx: CanvasRenderingContext2D, frame: string): void {
  const dressColor = '#e84888';
  const skin = '#fcd0a0';
  const hair = '#4a2020';

  // Hair
  ctx.fillStyle = hair;
  ctx.fillRect(2, 0, 8, 5);
  ctx.fillRect(1, 2, 1, 2);
  ctx.fillRect(10, 2, 1, 2);

  // Face
  ctx.fillStyle = skin;
  ctx.fillRect(3, 5, 6, 3);
  ctx.fillStyle = '#000';
  ctx.fillRect(5, 6, 1, 1);
  ctx.fillRect(8, 6, 1, 1);

  if (frame === 'help') {
    // Arms raised
    ctx.fillStyle = skin;
    ctx.fillRect(0, 8, 3, 2);
    ctx.fillRect(9, 8, 3, 2);
  }

  // Dress
  ctx.fillStyle = dressColor;
  ctx.fillRect(2, 8, 8, 6);
  ctx.fillRect(0, 14, 12, 8);

  // Belt/sash
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(3, 10, 6, 1);
}

export const PAULINE_PROG = {
  normal: cached('pauline-normal', 12, 22, (ctx) => drawPauline(ctx, 'normal')),
  help:   cached('pauline-help',   12, 22, (ctx) => drawPauline(ctx, 'help')),
};

// ═══════════════════════════════════════════════════════════════════════════════
// HAMMER PICKUP — 12x8
// ═══════════════════════════════════════════════════════════════════════════════

export const HAMMER_PROG = cached('hammer-pickup', 12, 8, (ctx) => {
  ctx.fillStyle = '#886040';
  ctx.fillRect(4, 0, 2, 6);
  ctx.fillStyle = '#a0a0a0';
  ctx.fillRect(2, 0, 8, 3);
});

// ═══════════════════════════════════════════════════════════════════════════════
// HEART — 8x8
// ═══════════════════════════════════════════════════════════════════════════════

export const HEART_PROG = cached('heart', 8, 8, (ctx) => {
  ctx.fillStyle = '#e83030';
  ctx.fillRect(2, 1, 2, 2);
  ctx.fillRect(6, 1, 2, 2);
  ctx.fillRect(1, 2, 6, 2);
  ctx.fillRect(0, 3, 4, 2);
  ctx.fillRect(6, 3, 4, 2);
  ctx.fillRect(1, 4, 4, 2);
  ctx.fillRect(5, 4, 4, 2);
  ctx.fillRect(2, 5, 2, 1);
  ctx.fillRect(6, 5, 2, 1);
});

// ═══════════════════════════════════════════════════════════════════════════════
// OIL DRUM — 18x16 + fire on top
// ═══════════════════════════════════════════════════════════════════════════════

function drawOilDrum(ctx: CanvasRenderingContext2D, fireFrame: number): void {
  // Drum body
  ctx.fillStyle = '#486898';
  ctx.fillRect(2, 6, 16, 12);
  ctx.fillStyle = '#385880';
  ctx.fillRect(2, 6, 16, 1);
  ctx.fillRect(2, 16, 16, 1);
  // Highlight
  ctx.fillStyle = '#6898c0';
  ctx.fillRect(4, 8, 2, 8);

  // Fire on top
  if (fireFrame % 2 === 0) {
    ctx.fillStyle = '#f89820';
    ctx.fillRect(6, 0, 10, 6);
    ctx.fillStyle = '#f8d800';
    ctx.fillRect(8, 0, 6, 5);
    ctx.fillStyle = '#e04010';
    ctx.fillRect(7, 1, 8, 3);
  } else {
    ctx.fillStyle = '#f89820';
    ctx.fillRect(5, 2, 12, 4);
    ctx.fillStyle = '#f8d800';
    ctx.fillRect(7, 2, 8, 3);
  }
}

export function getOilDrumProg(fireFrame: number): ProgSprite {
  return cached(`oil-drum-${fireFrame % 2}`, 20, 18, (ctx) => drawOilDrum(ctx, fireFrame));
}

// ═══════════════════════════════════════════════════════════════════════════════
// BONUS ITEMS
// ═══════════════════════════════════════════════════════════════════════════════

export const BONUS_HAT_PROG = cached('bonus-hat', 14, 10, (ctx) => {
  ctx.fillStyle = '#d82800';
  ctx.fillRect(3, 4, 8, 6);
  ctx.fillRect(1, 0, 12, 5);
});

export const BONUS_PURSE_PROG = cached('bonus-purse', 14, 10, (ctx) => {
  ctx.fillStyle = '#f8c800';
  ctx.fillRect(2, 2, 10, 8);
  ctx.fillStyle = '#d8a800';
  ctx.fillRect(4, 0, 6, 3);
});

export const BONUS_UMBRELLA_PROG = cached('bonus-umbrella', 12, 14, (ctx) => {
  ctx.fillStyle = '#4848f8';
  ctx.fillRect(2, 0, 8, 3);
  ctx.fillStyle = '#2828d8';
  ctx.fillRect(4, 3, 4, 1);
  ctx.fillStyle = '#888888';
  ctx.fillRect(5, 4, 2, 10);
});

// ═══════════════════════════════════════════════════════════════════════════════
// LADDER TILE — 8x8 single tile, designed to tile vertically.
// Rendered at native TILE×TILE in the baked stage background; stacking
// adjacent ladder tiles produces a continuous green ladder with a rung every
// four pixels, matching the original DK look.
// ═══════════════════════════════════════════════════════════════════════════════

export const LADDER_PROG = cached('ladder-tile', 8, 8, (ctx) => {
  // Rails
  ctx.fillStyle = '#60b860';
  ctx.fillRect(1, 0, 2, 8);
  ctx.fillRect(5, 0, 2, 8);
  // Rungs (light green)
  ctx.fillStyle = '#a8e8a8';
  ctx.fillRect(0, 2, 8, 1);
  ctx.fillRect(0, 6, 8, 1);
});
