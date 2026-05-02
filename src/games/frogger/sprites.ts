import { VEHICLE_DEFS, type VehicleType, type HomeBayState } from './entities.js';

// ─── Frog (top-down, arcade-accurate) ───────────────────────────────────────

export function drawFrog(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  _facingDir: 'up' | 'down' | 'left' | 'right',
  hopping: boolean,
  color1 = '#4CAF50', color2 = '#81C784', spots = '#1B5E20',
): void {
  ctx.save();
  ctx.translate(x, y);

  const s = hopping ? 0.85 : 1.0;
  ctx.scale(s, hopping ? 1 / s : 1);

  // Back legs
  ctx.fillStyle = spots;
  ctx.beginPath(); ctx.ellipse(-12, 4, 9, 5, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(12, 4, 9, 5, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-18, 6, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(18, 6, 5, 3, 0, 0, Math.PI * 2); ctx.fill();

  // Body
  ctx.fillStyle = color1;
  ctx.beginPath(); ctx.ellipse(0, -1, 15, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = color2;
  ctx.beginPath(); ctx.ellipse(0, 2, 9, 7, 0, 0, Math.PI * 2); ctx.fill();

  // Spots
  ctx.fillStyle = spots;
  ctx.beginPath(); ctx.arc(-5, -2, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(5, -2, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -6, 2.5, 0, Math.PI * 2); ctx.fill();

  // Front legs
  ctx.fillStyle = '#2E7D32';
  ctx.beginPath(); ctx.ellipse(-10, -10, 6, 4, -0.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(10, -10, 6, 4, 0.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = spots;
  ctx.beginPath(); ctx.ellipse(-14, -13, 4, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(14, -13, 4, 3, 0, 0, Math.PI * 2); ctx.fill();

  // Eyes
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(-6, -9, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(6, -9, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = spots;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(-6, -9, 6, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(6, -9, 6, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.arc(-6, -10, 2.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(6, -10, 2.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(-5, -11, 1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(7, -11, 1, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = spots;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(0, -3, 4, 0.2, Math.PI - 0.2); ctx.stroke();

  ctx.restore();
}

// ─── Vehicles ───────────────────────────────────────────────────────────────

export function drawVehicle(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  type: VehicleType,
  color: string,
  flipped: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);
  if (flipped) ctx.scale(-1, 1);

  const def = VEHICLE_DEFS[type];
  const w = def.width;
  const h = 20;

  if (type === 'truck') {
    // Cargo
    ctx.fillStyle = '#FF8F00';
    ctx.fillRect(-4, -h / 2, w * 0.55, h);
    ctx.fillStyle = '#FFB300';
    ctx.fillRect(-2, -h / 2 + 2, w * 0.53, 3);
    // Cab
    ctx.fillStyle = '#E65100';
    ctx.fillRect(-w / 2, -h / 2, w * 0.35, h);
    ctx.fillStyle = '#FF9800';
    ctx.fillRect(-w / 2 + 2, -h / 2 + 2, w * 0.3, h - 4);
    ctx.fillStyle = '#80DEEA';
    ctx.fillRect(-w / 2 + 4, -h / 2 + 2, w * 0.25, h / 2 - 3);
    [-w / 3, w / 4, w / 2.2].forEach(wx => {
      ctx.fillStyle = '#222';
      ctx.beginPath(); ctx.arc(wx, h / 2 - 2, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#555';
      ctx.beginPath(); ctx.arc(wx, h / 2 - 2, 3, 0, Math.PI * 2); ctx.fill();
    });
  } else if (type === 'racer') {
    ctx.fillStyle = color;
    ctx.fillRect(-w / 2, -h / 2, w, 14);
    ctx.fillStyle = def.roofColor;
    ctx.fillRect(-w / 2 + 1, -h / 2 + 1, w - 2, 2);
    ctx.fillStyle = '#333';
    ctx.fillRect(-6, -h / 2 + 2, 12, h / 2 + 1);
    ctx.fillStyle = '#FF6F00';
    ctx.fillRect(-w / 2 + 3, 0, w - 6, 3);
    [{ x: -12 }, { x: 12 }].forEach(({ x: wx }) => {
      ctx.fillStyle = '#111';
      ctx.beginPath(); ctx.arc(wx, h / 2, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#444';
      ctx.beginPath(); ctx.arc(wx, h / 2, 2, 0, Math.PI * 2); ctx.fill();
    });
  } else if (type === 'dozer') {
    ctx.fillStyle = '#444';
    ctx.fillRect(-w / 2 - 2, h / 2 - 5, w + 4, 7);
    ctx.fillStyle = '#555';
    for (let ix = -w / 2; ix < w / 2; ix += 5) ctx.fillRect(ix, h / 2 - 4, 3, 5);
    ctx.fillStyle = '#FFD600';
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = '#FF8F00';
    ctx.fillRect(w / 8, -h / 2, w * 0.35, h - 10);
    ctx.fillStyle = '#757575';
    ctx.fillRect(-w / 2 - 4, -h / 2 - 2, 6, h + 4);
  } else {
    // Sedan
    ctx.fillStyle = color;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = def.roofColor;
    ctx.fillRect(-w / 2 + 1, -h / 2, w - 2, 3);
    ctx.fillStyle = def.roofColor;
    ctx.fillRect(-w / 4, -h / 2 + 2, w / 2 - 2, h / 2 - 2);
    ctx.fillStyle = '#80DEEA';
    ctx.fillRect(-w / 4 + 2, -h / 2 + 3, w / 5, h / 2 - 6);
    ctx.fillRect(w / 8, -h / 2 + 3, w / 6, h / 2 - 6);
    ctx.fillStyle = '#9E9E9E';
    ctx.fillRect(-w / 2 - 1, 2, 4, 6);
    ctx.fillRect(w / 2 - 3, 2, 4, 6);
    ctx.fillStyle = '#FFEB3B';
    ctx.fillRect(w / 2 - 5, -h / 2 + 6, 3, 2);
    ctx.fillStyle = '#F44336';
    ctx.fillRect(-w / 2 + 2, -h / 2 + 14, 4, 2);
    [{ x: -w / 3.5, y: h / 2 }, { x: w / 3.5, y: h / 2 }].forEach(({ x: wx, y: wy }) => {
      ctx.fillStyle = '#222';
      ctx.beginPath(); ctx.arc(wx, wy - 2, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#666';
      ctx.beginPath(); ctx.arc(wx, wy - 2, 2.5, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = '#666';
    ctx.fillRect(-w / 2 - 2, h / 2 - 2, 4, 2);
  }

  ctx.restore();
}

// ─── Log ────────────────────────────────────────────────────────────────────

export function drawLog(ctx: CanvasRenderingContext2D, x: number, y: number, width: number): void {
  const h = 16;
  ctx.fillStyle = '#4E342E';
  ctx.fillRect(x - width / 2, y - h / 2, width, h);
  ctx.fillStyle = '#6D4C41';
  ctx.fillRect(x - width / 2 + 2, y - h / 2 + 2, width - 4, h - 4);

  const segs = Math.max(2, Math.floor(width / 18));
  for (let s = 0; s < segs; s++) {
    const sx = x - width / 2 + 4 + s * ((width - 8) / segs);
    ctx.fillStyle = '#8D6E63';
    ctx.fillRect(sx, y - h / 2 + 3, (width - 10) / segs - 2, h - 6);
    ctx.strokeStyle = '#5D4037';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.ellipse(sx + ((width - 10) / segs - 2) / 2, y, ((width - 10) / segs - 2) / 2, h / 3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = '#3E2723';
  ctx.fillRect(x - width / 2, y - h / 2, width, 2);
  ctx.fillRect(x - width / 2, y + h / 2 - 2, width, 2);
}

// ─── Turtle ─────────────────────────────────────────────────────────────────

export function drawTurtle(ctx: CanvasRenderingContext2D, x: number, y: number, diving: boolean): void {
  if (diving) {
    ctx.fillStyle = '#2E7D32';
    ctx.beginPath(); ctx.ellipse(x + 3, y + 6, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#388E3C';
    ctx.beginPath(); ctx.ellipse(x + 3, y + 4, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath(); ctx.arc(x + 16, y, 2, 0, Math.PI * 2); ctx.fill();
    return;
  }

  const r = 14;
  ctx.fillStyle = '#1B5E20';
  ctx.beginPath(); ctx.ellipse(x, y, r, r - 1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2E7D32';
  ctx.beginPath(); ctx.ellipse(x, y - 1, r - 1, r - 2, 0, 0, Math.PI * 2); ctx.fill();

  // Shell scutes
  ctx.strokeStyle = '#1B5E20';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x, y - r + 3); ctx.lineTo(x, y + r - 3); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - r + 3, y - 2); ctx.lineTo(x + r - 3, y - 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - r + 3, y + 4); ctx.lineTo(x + r - 3, y + 4); ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath(); ctx.ellipse(x, y - 3, r - 4, r - 6, 0, 0, Math.PI * 2); ctx.fill();

  // Head
  ctx.fillStyle = '#388E3C';
  ctx.beginPath(); ctx.ellipse(x - 2, y - r + 2, 6, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(x - 4, y - r, 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.arc(x - 4, y - r, 1, 0, Math.PI * 2); ctx.fill();

  // Legs
  ctx.fillStyle = '#388E3C';
  [{ x: -r + 2, dy: 3 }, { x: r - 2, dy: 3 }, { x: -r + 4, dy: -4 }, { x: r - 4, dy: -4 }].forEach(({ x: lx, dy: ly }) => {
    ctx.beginPath(); ctx.ellipse(x + lx, y + ly, 5, 3, 0.3, 0, Math.PI * 2); ctx.fill();
  });
}

// ─── Crocodile ──────────────────────────────────────────────────────────────

export function drawCrocodile(ctx: CanvasRenderingContext2D, x: number, y: number, _frame: number): void {
  const w = 100, h = 17;

  // Tail
  ctx.fillStyle = '#33691E';
  ctx.beginPath(); ctx.moveTo(x + w / 2, y - h / 2 + 2);
  ctx.lineTo(x + w / 2 + 16, y - 2);
  ctx.lineTo(x + w / 2 + 20, y);
  ctx.lineTo(x + w / 2 + 16, y + 2);
  ctx.lineTo(x + w / 2, y + h / 2 - 2);
  ctx.fill();
  ctx.fillStyle = '#558B2F';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(x + w / 2 + 4 + i * 4, y - 3);
    ctx.lineTo(x + w / 2 + 8 + i * 4, y - 8); ctx.lineTo(x + w / 2 + 12 + i * 4, y - 3); ctx.fill();
  }

  // Body
  ctx.fillStyle = '#33691E';
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.fillStyle = '#8BC34A';
  ctx.fillRect(x - w / 2, y + 2, w, h / 2 - 2);
  ctx.fillStyle = '#558B2F';
  for (let ix = x - w / 2 + 6; ix < x + w / 2 - 10; ix += 9) {
    ctx.beginPath(); ctx.moveTo(ix, y - h / 2); ctx.lineTo(ix + 4, y - h / 2 - 6); ctx.lineTo(ix + 8, y - h / 2); ctx.fill();
  }

  // Head
  ctx.fillStyle = '#33691E';
  ctx.fillRect(x - w / 2 - 16, y - h / 2 - 2, 20, h + 4);
  ctx.fillStyle = '#2E7D32';
  ctx.fillRect(x - w / 2 - 16, y - h / 2 - 4, 24, h / 2 + 2);
  ctx.fillStyle = '#388E3C';
  ctx.fillRect(x - w / 2 - 16, y + 2, 24, h / 2 + 2);

  // Teeth
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath(); ctx.moveTo(x - w / 2 - 14 + i * 5, y);
    ctx.lineTo(x - w / 2 - 12 + i * 5, y - 6); ctx.lineTo(x - w / 2 - 10 + i * 5, y); ctx.fill();
  }
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(x - w / 2 - 12 + i * 5, y);
    ctx.lineTo(x - w / 2 - 10 + i * 5, y + 5); ctx.lineTo(x - w / 2 - 8 + i * 5, y); ctx.fill();
  }

  // Eye
  ctx.fillStyle = '#FFEB3B';
  ctx.beginPath(); ctx.arc(x - w / 2 - 8, y - h / 2 - 2, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.arc(x - w / 2 - 8, y - h / 2 - 2, 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.arc(x - w / 2 - 14, y - h / 2 - 1, 1.5, 0, Math.PI * 2); ctx.fill();
}

// ─── Snake ──────────────────────────────────────────────────────────────────

export function drawSnake(ctx: CanvasRenderingContext2D, x: number, y: number, _frame: number): void {
  const colors = ['#2E7D32', '#388E3C', '#2E7D32', '#388E3C', '#2E7D32', '#388E3C'];
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = colors[i]!;
    const sx = x - 26 + i * 8, sy = y - 8 + (i % 2) * 6;
    ctx.beginPath(); ctx.ellipse(sx + 4, sy + 5, 6, 5, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Head
  ctx.fillStyle = '#2E7D32';
  ctx.beginPath(); ctx.ellipse(x + 20, y + 1, 8, 6.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(x + 18, y - 2, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.arc(x + 18, y - 2, 1.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#F44336';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x + 26, y - 2); ctx.lineTo(x + 32, y - 4); ctx.lineTo(x + 34, y - 2); ctx.stroke();
  // Scale dots
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(x - 24 + i * 8 + 1, y - 5 + (i % 2) * 6 + 1, 3, 3);
  }
}

// ─── Fly ────────────────────────────────────────────────────────────────────

export function drawFly(ctx: CanvasRenderingContext2D, x: number, y: number, frame: number): void {
  const wingAngle = frame % 4 < 2 ? -0.3 : 0.3;
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(x - 3, y - 8, 5, 3, wingAngle, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 3, y - 8, 5, 3, -wingAngle, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#222';
  ctx.fillRect(x - 1.5, y - 3, 3, 6);
  ctx.fillStyle = '#444';
  ctx.fillRect(x - 2, y - 5, 4, 3);
  ctx.fillStyle = '#F44336';
  ctx.fillRect(x - 3, y - 5, 2, 1.5);
  ctx.fillRect(x + 1, y - 5, 2, 1.5);
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 0.5;
  [-1, 0, 1].forEach(o => {
    ctx.beginPath(); ctx.moveTo(x + o, y); ctx.lineTo(x + o * 3, y + 2); ctx.stroke();
  });
  ctx.lineWidth = 1;
}

// ─── Home Bay ───────────────────────────────────────────────────────────────

export function drawHomeBay(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  state: HomeBayState,
  frame: number,
): void {
  const grad = ctx.createLinearGradient(x, y - 16, x, y + 16);
  grad.addColorStop(0, '#0a1a0a');
  grad.addColorStop(1, '#0d2d0d');
  ctx.fillStyle = grad;
  ctx.fillRect(x - 42, y - 16, 84, 32);
  ctx.strokeStyle = '#4CAF50';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x - 42, y - 16, 84, 32);
  ctx.strokeStyle = 'rgba(76,175,80,0.3)';
  ctx.strokeRect(x - 39, y - 13, 78, 26);

  // Lily pad
  ctx.fillStyle = '#2E7D32';
  ctx.beginPath(); ctx.ellipse(x, y + 6, 18, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 3, y + 6); ctx.lineTo(x, y + 15); ctx.lineTo(x + 3, y + 6); ctx.fill();

  if (state === 'filled') {
    drawFrog(ctx, x, y, 'up', false, '#4CAF50', '#81C784', '#1B5E20');
  } else if (state === 'fly') {
    drawFrog(ctx, x, y - 1, 'up', false, '#4CAF50', '#81C784', '#1B5E20');
    drawFly(ctx, x + 22, y - 6, frame);
  }
}

// ─── Death Effects ──────────────────────────────────────────────────────────

export function drawCarSplat(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = '#4CAF50';
  ctx.beginPath(); ctx.ellipse(x, y + 4, 12, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#81C784';
  ctx.beginPath(); ctx.arc(x - 3, y + 2, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 3, y + 2, 2, 0, Math.PI * 2); ctx.fill();
}

// ─── HUD Elements ───────────────────────────────────────────────────────────

export function drawTimerBar(ctx: CanvasRenderingContext2D, x: number, y: number, pct: number): void {
  const w = 160, h = 8;
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(x, y, w, h);
  const color = pct > 0.4 ? '#4CAF50' : pct > 0.2 ? '#FFEB3B' : '#F44336';
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * pct, h);
  ctx.strokeStyle = '#555';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);

  for (let t = 20; t < w; t += 20) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(x + t, y, 1, h);
  }

  if (pct < 0.2) {
    // Skull icon
    const sx = x + w + 6, sy = y + h / 2;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(sx, sy, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(sx - 2, sy - 1, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + 2, sy - 1, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(sx - 2, sy + 2, 4, 1);
  }
}

export function drawScorePopup(ctx: CanvasRenderingContext2D, x: number, y: number, text: string): void {
  ctx.fillStyle = '#FFEB3B';
  ctx.font = 'bold 10px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
  ctx.textAlign = 'start';
}
