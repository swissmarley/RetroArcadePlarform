import {
  TILE, FULL_W, FULL_H, HUD_H, PLAYFIELD_W, PLAYFIELD_H,
  type MarioState, type EnemyState, type ItemState,
  type CoinParticle, type FireballState, type ParticleState,
} from './entities.js';
import { type LevelDef, getTileAt, isSolid } from './level.js';
import { type SpriteSheets, getSheets, blitSprite, blitCentered } from './sprites.js';

export interface Scene {
  level: LevelDef;
  mario: MarioState;
  cameraX: number;
  enemies: EnemyState[];
  items: ItemState[];
  coinParticles: CoinParticle[];
  fireballs: FireballState[];
  particles: ParticleState[];
  score: number;
  coins: number;
  world: number;
  levelNum: number;
  lives: number;
  timeLeft: number;
  overlay: 'none' | 'ready' | 'gameOver' | 'stageClear' | 'win';
  overlayBlink: boolean;
  flashWhite: boolean;
  paused: boolean;
}

export function fitToCanvas(ctx: CanvasRenderingContext2D, cw: number, ch: number): void {
  const scale = Math.min(cw / FULL_W, ch / FULL_H);
  const dx = Math.floor((cw - FULL_W * scale) / 2);
  const dy = Math.floor((ch - FULL_H * scale) / 2);
  ctx.translate(dx, dy);
  ctx.scale(scale, scale);
}

const bgCache = new Map<string, HTMLCanvasElement>();
export function clearBgCache(): void { bgCache.clear(); }

function bakeBackground(level: LevelDef): HTMLCanvasElement {
  const key = `bg-${level.theme}`;
  const cached = bgCache.get(key);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = PLAYFIELD_W;
  c.height = PLAYFIELD_H;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  switch (level.theme) {
    case 'overworld':
      // Sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, PLAYFIELD_H * 0.6);
      sky.addColorStop(0, '#5c94fc');
      sky.addColorStop(1, '#a4d4fc');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, PLAYFIELD_W, PLAYFIELD_H * 0.7);

      // Clouds
      ctx.fillStyle = '#ffffff';
      drawCloud(ctx, 40, 40, 1);
      drawCloud(ctx, 160, 60, 0.7);
      drawCloud(ctx, 300, 35, 1.2);
      drawCloud(ctx, 480, 55, 0.8);
      drawCloud(ctx, 560, 30, 1);

      // Hills
      ctx.fillStyle = '#6dba4a';
      drawHill(ctx, 120, PLAYFIELD_H * 0.65, 100, 50);
      drawHill(ctx, 340, PLAYFIELD_H * 0.67, 80, 35);
      drawHill(ctx, 550, PLAYFIELD_H * 0.66, 90, 40);

      // Small bushes
      ctx.fillStyle = '#48a030';
      drawBush(ctx, 200, PLAYFIELD_H * 0.68, 40, 14);
      drawBush(ctx, 420, PLAYFIELD_H * 0.68, 30, 12);
      break;

    case 'underground':
      ctx.fillStyle = '#000010';
      ctx.fillRect(0, 0, PLAYFIELD_W, PLAYFIELD_H);
      // Subtle brick pattern in background
      ctx.strokeStyle = '#1a1a3a';
      ctx.lineWidth = 1;
      for (let x = 0; x < PLAYFIELD_W; x += 32) {
        for (let y = 0; y < PLAYFIELD_H; y += 16) {
          ctx.strokeRect(x + 1, y + 1, 30, 14);
        }
      }
      break;

    case 'castle':
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, PLAYFIELD_W, PLAYFIELD_H);
      // Stone texture
      ctx.fillStyle = '#1a1a1a';
      for (let x = 0; x < PLAYFIELD_W; x += 32) {
        for (let y = 0; y < PLAYFIELD_H; y += 32) {
          ctx.fillRect(x + 2, y + 2, 28, 28);
        }
      }
      break;

    case 'underwater':
      const waterBg = ctx.createLinearGradient(0, 0, 0, PLAYFIELD_H);
      waterBg.addColorStop(0, '#000068');
      waterBg.addColorStop(1, '#0000a0');
      ctx.fillStyle = waterBg;
      ctx.fillRect(0, 0, PLAYFIELD_W, PLAYFIELD_H);
      // Wavy lines
      ctx.strokeStyle = '#2020c0';
      ctx.lineWidth = 1;
      for (let y = 0; y < PLAYFIELD_H; y += 20) {
        ctx.beginPath();
        for (let x = 0; x < PLAYFIELD_W; x += 4) {
          ctx.lineTo(x, y + Math.sin(x * 0.02 + y * 0.05) * 4);
        }
        ctx.stroke();
      }
      break;
  }

  bgCache.set(key, c);
  return c;
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillRect(0, 0, 32, 8);
  ctx.fillRect(10, -6, 16, 14);
  ctx.fillRect(24, 0, 16, 6);
  ctx.restore();
}

function drawHill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.quadraticCurveTo(x, y - h, x + w / 2, y);
  ctx.fill();
}

function drawBush(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.fillRect(x - w / 3, y - h - 4, w * 0.6, 6);
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN DRAW
// ═══════════════════════════════════════════════════════════════════════════════

export function drawScene(ctx: CanvasRenderingContext2D, s: Scene): void {
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, FULL_W, FULL_H);

  if (s.flashWhite) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, HUD_H, PLAYFIELD_W, PLAYFIELD_H);
    drawHUD(ctx, s);
    ctx.restore();
    return;
  }

  const sheets = getSheets();

  // Background
  const bg = bakeBackground(s.level);
  const parallaxOffset = s.cameraX * 0.3;
  ctx.drawImage(bg, -(parallaxOffset % PLAYFIELD_W), HUD_H);
  if (parallaxOffset > 0) {
    ctx.drawImage(bg, PLAYFIELD_W - (parallaxOffset % PLAYFIELD_W), HUD_H);
  }

  // Playfield clip
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, HUD_H, PLAYFIELD_W, PLAYFIELD_H);
  ctx.clip();

  const pfTop = HUD_H;
  const camX = s.cameraX;

  // Tiles
  drawTiles(ctx, s.level, camX, pfTop, sheets);

  // Items
  for (const item of s.items) {
    if (item.collected) continue;
    drawItem(ctx, item, camX, pfTop, sheets);
  }

  // Coin particles
  for (const c of s.coinParticles) {
    const alpha = c.life / c.maxLife;
    ctx.fillStyle = `rgba(255, 200, 0, ${alpha})`;
    const sx = c.x - camX - 4;
    const sy = c.y + pfTop - 4;
    ctx.fillRect(sx, sy, 8, 8);
  }

  // Fireballs
  for (const fb of s.fireballs) {
    if (sheets?.fireball) {
      blitCentered(ctx, sheets.fireball, fb.x - camX, fb.y + pfTop, 6, 6);
    } else {
      ctx.fillStyle = '#ff8800';
      ctx.fillRect(fb.x - camX - 3, fb.y + pfTop - 3, 6, 6);
    }
  }

  // Enemies
  for (const enemy of s.enemies) {
    if (enemy.phase === 'dead') continue;
    drawEnemy(ctx, enemy, camX, pfTop, sheets);
  }

  // Mario
  drawMario(ctx, s.mario, camX, pfTop, sheets);

  // Particles
  for (const p of s.particles) {
    const alpha = p.life / p.maxLife;
    ctx.fillStyle = p.color.replace('1)', `${alpha})`);
    ctx.fillRect(p.x - camX - p.size / 2, p.y + pfTop - p.size / 2, p.size, p.size);
  }

  // Overlays
  drawOverlay(ctx, s);

  ctx.restore(); // end clip

  // HUD
  drawHUD(ctx, s);

  if (s.paused) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, FULL_W, FULL_H);
    ctx.fillStyle = '#ffffff';
    ctx.font = '14px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', FULL_W / 2, FULL_H / 2);
    ctx.textAlign = 'start';
  }

  ctx.restore();
}

// ═══════════════════════════════════════════════════════════════════════════════
// TILES
// ═══════════════════════════════════════════════════════════════════════════════

function drawTiles(
  ctx: CanvasRenderingContext2D,
  level: LevelDef,
  camX: number,
  pfTop: number,
  sheets: SpriteSheets | null,
): void {
  const startTX = Math.floor(camX / TILE);
  const endTX = Math.min(level.width, startTX + Math.ceil(PLAYFIELD_W / TILE) + 1);

  for (let ty = 0; ty < level.height; ty++) {
    const row = level.grid[ty]!;
    for (let tx = startTX; tx < endTX; tx++) {
      const ch = row[tx]!;
      if (ch === ' ' || ch === '.' || ch === 'M' || ch === 'A' || ch === 'X' || ch === 'Z') continue;

      const sx = tx * TILE - camX;
      const sy = ty * TILE + pfTop;

      drawTile(ctx, ch, sx, sy, level.theme, sheets);
    }
  }
}

function drawTile(
  ctx: CanvasRenderingContext2D,
  ch: string,
  sx: number,
  sy: number,
  theme: string,
  sheets: SpriteSheets | null,
): void {
  switch (ch) {
    case '#':
      if (sheets) {
        const img = theme === 'underground' ? sheets.groundUg :
                    theme === 'castle' ? sheets.groundCastle :
                    sheets.ground;
        ctx.drawImage(img, sx, sy, TILE, TILE);
      } else {
        ctx.fillStyle = theme === 'underground' ? '#6b4c30' :
                        theme === 'castle' ? '#444444' : '#c84c0c';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = '#000';
        ctx.fillRect(sx, sy, TILE, 1);
      }
      break;
    case 'B':
      if (sheets?.brick) {
        ctx.drawImage(sheets.brick, sx, sy, TILE, TILE);
      } else {
        ctx.fillStyle = '#c84c30';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = '#000';
        ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
      }
      break;
    case '?':
      if (sheets?.qblock) {
        ctx.drawImage(sheets.qblock, sx, sy, TILE, TILE);
      } else {
        ctx.fillStyle = '#e8a010';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = '#000';
        ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
        ctx.fillText('?', sx + 5, sy + 12);
      }
      break;
    case 'Q':
      if (sheets?.qblock) {
        ctx.drawImage(sheets.qblock, sx, sy, TILE, TILE);
      } else {
        ctx.fillStyle = '#e8a010';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = '#000';
        ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
        ctx.fillText('?', sx + 5, sy + 12);
      }
      break;
    case 'H':
      if (sheets?.hardBlock) {
        ctx.drawImage(sheets.hardBlock, sx, sy, TILE, TILE);
      } else {
        ctx.fillStyle = '#888888';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = '#000';
        ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
      }
      break;
    case 'E':
      if (sheets?.emptyBlock) {
        ctx.drawImage(sheets.emptyBlock, sx, sy, TILE, TILE);
      } else {
        ctx.fillStyle = '#604020';
        ctx.fillRect(sx, sy, TILE, TILE);
      }
      break;
    case '[': case ']': case '{': case '}': case 'P':
      if (sheets?.pipe) {
        // Use pipe image; adjust based on which part
        ctx.drawImage(sheets.pipe, sx, sy, TILE, TILE);
      } else {
        ctx.fillStyle = '#30b830';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = '#208820';
        ctx.fillRect(sx + 2, sy, TILE - 4, TILE);
      }
      break;
    case 'C':
      if (sheets?.castle) {
        ctx.drawImage(sheets.castle, sx, sy, TILE, TILE);
      } else {
        ctx.fillStyle = '#888888';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = '#000';
        ctx.strokeRect(sx, sy, TILE, TILE);
      }
      break;
    case 'D':
      ctx.fillStyle = '#000000';
      ctx.fillRect(sx + 4, sy + 4, TILE - 8, TILE - 4);
      break;
    case 'F':
      if (sheets?.flagPole) {
        ctx.drawImage(sheets.flagPole, sx - 2, sy - TILE * 12, 6, TILE * 14);
      } else {
        ctx.fillStyle = '#30b830';
        ctx.fillRect(sx + 6, sy - TILE * 10, 4, TILE * 12);
        ctx.fillStyle = '#00ff00';
        ctx.fillRect(sx + 3, sy - TILE * 10, 10, 8);
      }
      break;
    case 'f':
      // flag pole shaft
      ctx.fillStyle = '#30b830';
      ctx.fillRect(sx + 7, sy, 2, TILE);
      break;
    case 'T':
      // flag top ball
      ctx.fillStyle = '#00ff00';
      ctx.fillRect(sx + 5, sy + 2, 6, 6);
      break;
    case 'L':
      // lava
      ctx.fillStyle = '#ff4400';
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = '#ff8800';
      for (let i = 0; i < TILE; i += 4) {
        ctx.fillRect(sx + i, sy + 2 + Math.sin(i * 2) * 2, 2, 4);
      }
      break;
    case 'W':
      ctx.fillStyle = '#2040d0';
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = '#6078f0';
      for (let i = 0; i < TILE; i += 4) {
        ctx.fillRect(sx + i, sy + 2 + Math.sin(i * 2) * 2, 2, 4);
      }
      break;
    case '_':
      // bridge
      ctx.fillStyle = '#604020';
      ctx.fillRect(sx, sy, TILE, TILE / 2);
      ctx.fillStyle = '#805830';
      ctx.fillRect(sx, sy + TILE / 2, TILE, 2);
      break;
    case '=':
      // platform
      ctx.fillStyle = '#80a0c0';
      ctx.fillRect(sx, sy, TILE, TILE / 2);
      ctx.fillStyle = '#000';
      ctx.fillRect(sx, sy, TILE, 1);
      break;
    case '*':
      // fire bar marker - drawn separately
      break;
    case '1': case 's': case 'U':
      // These are item markers in blocks, rendered as their block type
      if (sheets?.qblock) {
        ctx.drawImage(sheets.qblock, sx, sy, TILE, TILE);
      } else {
        ctx.fillStyle = '#e8a010';
        ctx.fillRect(sx, sy, TILE, TILE);
      }
      break;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// MARIO
// ═══════════════════════════════════════════════════════════════════════════════

function drawMario(
  ctx: CanvasRenderingContext2D,
  m: MarioState,
  camX: number,
  pfTop: number,
  sheets: SpriteSheets | null,
): void {
  const sx = m.x - camX;
  const sy = m.y + pfTop;
  const flipH = m.dir === 'left';
  const invisible = m.invincibleMs > 0 && Math.floor(m.invincibleMs / 50) % 2 === 0;

  if (m.phase === 'death') {
    if (sheets?.marioDeath) {
      blitCentered(ctx, sheets.marioDeath, sx, sy, MARIO_SIZE_W, MARIO_SIZE_H);
    } else {
      ctx.fillStyle = '#d82800';
      ctx.fillRect(sx - MARIO_SIZE_W / 2, sy - MARIO_SIZE_H * 2, MARIO_SIZE_W, MARIO_SIZE_H);
    }
    return;
  }

  if (m.phase === 'dead') return;
  if (invisible) return;

  // Star power rainbow effect
  if (m.starPowerMs > 0) {
    const colors = ['#ff0000', '#ff8800', '#ffff00', '#00ff00', '#0088ff', '#8800ff'];
    ctx.fillStyle = colors[Math.floor(Date.now() / 100) % colors.length]!;
  }

  if (m.form === 'small') {
    const img = getMarioSmallSprite(m, sheets);
    drawMarioImg(ctx, img, sx, sy, 14, 16, flipH);
    return;
  }

  // Big mario
  const img = getMarioBigSprite(m, sheets);
  drawMarioImg(ctx, img, sx, sy, 14, 32, flipH);
}

const MARIO_SIZE_W = 14;
const MARIO_SIZE_H = 16;

function getMarioSmallSprite(m: MarioState, sheets: SpriteSheets | null): HTMLImageElement | null {
  if (!sheets) return null;
  switch (m.phase) {
    case 'jump': return m.starPowerMs > 0 ? sheets.smallFireMarioJump : sheets.smallMarioJump;
    case 'walk': return sheets.marioWalk;
    case 'grow': return sheets.superMario;
    default: return sheets.smallMario;
  }
}

function getMarioBigSprite(m: MarioState, sheets: SpriteSheets | null): HTMLImageElement | null {
  if (!sheets) return null;
  switch (m.phase) {
    case 'jump':
      return m.form === 'fire' ? sheets.fireMarioJump : sheets.superMarioJump;
    case 'crouch':
      return m.form === 'fire' ? sheets.fireMarioDuck : sheets.superMarioDuck;
    case 'walk':
      return m.form === 'fire' ? sheets.fireMario : sheets.superMario;
    case 'skid':
      return m.form === 'fire' ? sheets.fireMarioDuck : sheets.superMarioDuck;
    default:
      return m.form === 'fire' ? sheets.fireMario : sheets.superMario;
  }
}

function drawMarioImg(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  sx: number, sy: number, w: number, h: number,
  flipH: boolean,
): void {
  if (img) {
    blitSprite(ctx, img, sx - w / 2, sy - h, w, h, flipH);
  } else {
    // Fallback rectangle
    ctx.fillStyle = '#d82800';
    const fx = flipH ? sx + w / 2 : sx - w / 2;
    ctx.save();
    if (flipH) { ctx.translate(fx + w, sy - h); ctx.scale(-1, 1); }
    else { ctx.translate(fx, sy - h); }
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// ENEMIES
// ═══════════════════════════════════════════════════════════════════════════════

function drawEnemy(
  ctx: CanvasRenderingContext2D,
  e: EnemyState,
  camX: number,
  pfTop: number,
  sheets: SpriteSheets | null,
): void {
  const sx = e.x - camX;
  const sy = e.y + pfTop;
  const flipH = e.vx > 0;

  if (e.phase === 'stomped') {
    // Draw flattened
    ctx.fillStyle = '#884400';
    ctx.fillRect(sx - e.w / 2, sy - 4, e.w, 4);
    return;
  }

  let img: HTMLImageElement | null = null;
  const [dw, dh] = [e.w, e.h];

  switch (e.kind) {
    case 'goomba':
      img = sheets?.goomba || null;
      break;
    case 'koopa-green':
    case 'koopa-red':
      if (e.phase === 'shell' || e.phase === 'shell-moving' || e.phase === 'kicked') {
        img = sheets?.shellGreen || null;
      } else {
        img = sheets?.koopaGreen || null;
      }
      break;
    case 'paratroopa-green':
    case 'paratroopa-red':
      img = sheets?.koopaGreen || null;
      break;
    case 'piranha':
      if (e.visible) img = sheets?.piranha || null;
      break;
    case 'bowser':
      img = sheets?.bowser || null;
      break;
    case 'hammer-bro':
      img = sheets?.hammerBro || null;
      break;
    case 'bullet-bill':
      img = sheets?.bulletBill || null;
      break;
    case 'buzzy-beetle':
      img = e.phase === 'shell' ? sheets?.buzzyShell || null : sheets?.buzzyBeetle || null;
      break;
    case 'spiny':
    case 'cheep-cheep':
    case 'blooper':
    case 'lakitu':
      img = sheets?.goomba || null; // fallback
      break;
  }

  if (img) {
    blitSprite(ctx, img, sx - dw / 2, sy - dh, dw, dh, flipH);
  } else {
    ctx.fillStyle = getEnemyColor(e.kind);
    ctx.fillRect(sx - dw / 2, sy - dh, dw, dh);
  }
}

function getEnemyColor(kind: string): string {
  switch (kind) {
    case 'goomba': return '#884400';
    case 'koopa-green': return '#30b830';
    case 'koopa-red': return '#d84040';
    case 'paratroopa-green': return '#48d848';
    case 'paratroopa-red': return '#e86060';
    case 'piranha': return '#e84040';
    case 'bowser': return '#f8a020';
    case 'hammer-bro': return '#40a040';
    case 'bullet-bill': return '#404040';
    case 'buzzy-beetle': return '#4040d0';
    default: return '#884400';
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// ITEMS
// ═══════════════════════════════════════════════════════════════════════════════

function drawItem(
  ctx: CanvasRenderingContext2D,
  item: ItemState,
  camX: number,
  pfTop: number,
  sheets: SpriteSheets | null,
): void {
  const sx = item.x - camX;
  const sy = item.y + pfTop;

  let img: HTMLImageElement | null = null;
  switch (item.kind) {
    case 'mushroom': img = sheets?.mushroom || null; break;
    case 'fire-flower': img = sheets?.fireFlower || null; break;
    case 'star': img = sheets?.star || null; break;
    case 'one-up': img = sheets?.oneUp || null; break;
    case 'coin': img = sheets?.coinSprite || null; break;
  }

  if (img) {
    blitSprite(ctx, img, sx - item.w / 2, sy - item.h, item.w, item.h);
  } else {
    ctx.fillStyle = getItemColor(item.kind);
    ctx.fillRect(sx - item.w / 2, sy - item.h, item.w, item.h);
  }
}

function getItemColor(kind: string): string {
  switch (kind) {
    case 'mushroom': return '#f80000';
    case 'fire-flower': return '#f8a000';
    case 'star': return '#f8f800';
    case 'one-up': return '#30f830';
    case 'coin': return '#f8c800';
    default: return '#f80000';
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// OVERLAY
// ═══════════════════════════════════════════════════════════════════════════════

function drawOverlay(ctx: CanvasRenderingContext2D, s: Scene): void {
  if (s.overlay === 'none') return;

  ctx.font = '10px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  const centerY = HUD_H + PLAYFIELD_H / 2 - 48;

  switch (s.overlay) {
    case 'ready':
      ctx.fillStyle = '#ffffff';
      ctx.fillText('WORLD ' + s.world + '-' + s.levelNum, PLAYFIELD_W / 2, centerY);
      if (s.overlayBlink) {
        ctx.fillText('GET READY!', PLAYFIELD_W / 2, centerY + 20);
      }
      break;
    case 'gameOver':
      ctx.fillStyle = '#ff0000';
      ctx.fillText('GAME OVER', PLAYFIELD_W / 2, centerY);
      break;
    case 'stageClear':
      ctx.fillStyle = '#ffffff';
      ctx.fillText('STAGE CLEAR!', PLAYFIELD_W / 2, centerY);
      break;
    case 'win':
      ctx.fillStyle = '#ffe600';
      ctx.fillText('THANK YOU MARIO!', PLAYFIELD_W / 2, centerY);
      ctx.fillText('YOUR QUEST IS OVER.', PLAYFIELD_W / 2, centerY + 20);
      break;
  }

  ctx.textAlign = 'start';
}

// ═══════════════════════════════════════════════════════════════════════════════
// HUD
// ═══════════════════════════════════════════════════════════════════════════════

function drawHUD(ctx: CanvasRenderingContext2D, s: Scene): void {
  ctx.fillStyle = '#ffffff';
  ctx.font = '9px "Press Start 2P", monospace';

  const topY = 12;

  // MARIO (score label)
  ctx.fillText('MARIO', 16, topY);
  ctx.fillText(String(Math.floor(s.score)).padStart(6, '0'), 16, topY + 12);

  // COINS
  ctx.fillText('COIN', 112, topY);
  const coinSymbol = getSheets()?.coinSprite;
  if (coinSymbol) {
    ctx.drawImage(coinSymbol, 112, topY + 4, 8, 8);
    ctx.fillText('x' + String(s.coins).padStart(2, '0'), 124, topY + 12);
  } else {
    ctx.fillText('x' + String(s.coins).padStart(2, '0'), 112, topY + 12);
  }

  // WORLD
  ctx.fillText('WORLD', 176, topY);
  ctx.fillText(s.world + '-' + s.levelNum, 184, topY + 12);

  // TIME
  ctx.fillText('TIME', 240, topY);
  ctx.fillText(String(Math.ceil(s.timeLeft)).padStart(3, '0'), 248, topY + 12);

  // LIVES
  ctx.fillText('LIVES', 304, topY);
  ctx.fillText(String(s.lives), 312, topY + 12);

  // High score area
  ctx.fillText('HI SCORE', 360, topY);
  ctx.fillText(String(Math.floor(s.score)).padStart(6, '0'), 368, topY + 12);
}
