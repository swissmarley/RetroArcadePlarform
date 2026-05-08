import type { ObstacleType } from './entities.js';

// ─── Paperboy sprite (person on bike) ──────────────────────────────────────

export function drawPaperboy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  steer: number,
  frame: number, // animation frame 0-3 for pedaling
): void {
  ctx.save();
  ctx.translate(x, y);

  // Slight lean based on steering
  ctx.rotate(steer * 0.08);

  // Bike frame
  ctx.strokeStyle = '#888';
  ctx.lineWidth = 2;
  // Wheels
  const wheelRadius = 8;
  const wheelBase = 14;
  ctx.beginPath();
  ctx.arc(-wheelBase, 0, wheelRadius, 0, Math.PI * 2);
  ctx.arc(wheelBase, 0, wheelRadius, 0, Math.PI * 2);
  ctx.stroke();

  // Wheel spokes (animated)
  ctx.strokeStyle = '#aaa';
  ctx.lineWidth = 1;
  for (const wx of [-wheelBase, wheelBase]) {
    ctx.beginPath();
    ctx.moveTo(wx, -wheelRadius + 2);
    ctx.lineTo(wx, wheelRadius - 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx - wheelRadius + 2, 0);
    ctx.lineTo(wx + wheelRadius - 2, 0);
    ctx.stroke();
  }

  // Frame bar
  ctx.strokeStyle = '#aaa';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-wheelBase, 0);
  ctx.lineTo(-6, -10);
  ctx.lineTo(6, -10);
  ctx.lineTo(wheelBase, 0);
  ctx.stroke();

  // Handlebar
  ctx.strokeStyle = '#aaa';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(4, -10);
  ctx.lineTo(-2, -16);
  ctx.stroke();

  // Paperboy body
  ctx.fillStyle = '#f5f5dc'; // light skin
  ctx.fillRect(-4, -28, 8, 10); // head
  ctx.fillStyle = '#0000cc'; // blue shirt
  ctx.fillRect(-5, -18, 10, 8); // torso
  ctx.fillStyle = '#cc0000'; // red hat
  ctx.fillRect(-5, -32, 10, 5);

  // Legs (animated pedaling)
  ctx.strokeStyle = '#333366';
  ctx.lineWidth = 2;
  const legAngle = Math.sin((frame * Math.PI) / 2) * 0.4;
  ctx.beginPath();
  ctx.moveTo(-2, -10);
  ctx.lineTo(-8 + legAngle * 10, -2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(2, -10);
  ctx.lineTo(8 - legAngle * 10, -2);
  ctx.stroke();

  // Paper bag on back
  ctx.fillStyle = '#c8a84e';
  ctx.fillRect(-8, -20, 6, 10);

  ctx.restore();
}

// ─── Obstacle sprites ──────────────────────────────────────────────────────

export function drawObstacle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  type: ObstacleType,
  wobblePhase: number,
): void {
  ctx.save();
  ctx.translate(x, y);

  switch (type) {
    case 'tire': {
      // Manhole cover — a static disc set into the asphalt. No bounce, no spin.
      ctx.fillStyle = '#3a3a3a';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1f1f1f';
      ctx.lineWidth = 1;
      ctx.stroke();
      // Inner ring
      ctx.strokeStyle = '#555';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.stroke();
      // Cross detail typical of utility covers
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(7, 0);
      ctx.moveTo(0, -7);
      ctx.lineTo(0, 7);
      ctx.stroke();
      break;
    }
    case 'dog': {
      // Dog body
      ctx.fillStyle = '#c8a84e';
      ctx.fillRect(-10, -4, 16, 8);
      // Head
      ctx.fillRect(8, -6, 8, 8);
      // Ear
      ctx.fillStyle = '#a08030';
      ctx.fillRect(10, -10, 5, 6);
      // Legs
      const legLift = Math.sin(wobblePhase * 6) * 3;
      ctx.fillStyle = '#c8a84e';
      ctx.fillRect(-6, 4, 4, 3 - legLift);
      ctx.fillRect(2, 4, 4, 3 + legLift);
      ctx.fillRect(8, 4, 4, 3 - legLift);
      ctx.fillRect(14, 4, 4, 3 + legLift);
      // Tail
      ctx.strokeStyle = '#c8a84e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, -2);
      ctx.lineTo(-14, -8 + Math.sin(wobblePhase * 4) * 3);
      ctx.stroke();
      break;
    }
    case 'rcCar': {
      // Car body
      ctx.fillStyle = '#cc0000';
      ctx.fillRect(-10, -6, 18, 8);
      // Wheels
      ctx.fillStyle = '#333';
      ctx.fillRect(-8, 2, 5, 5);
      ctx.fillRect(6, 2, 5, 5);
      // Antenna
      ctx.strokeStyle = '#aaa';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(4, -6);
      ctx.lineTo(10 + Math.sin(wobblePhase * 8) * 2, -14);
      ctx.stroke();
      // Window
      ctx.fillStyle = '#88ccff';
      ctx.fillRect(2, -4, 4, 3);
      break;
    }
    case 'skateboarder': {
      // Board
      ctx.fillStyle = '#8B4513';
      ctx.fillRect(-12, 8, 20, 4);
      // Wheels
      ctx.fillStyle = '#ff2bd6';
      ctx.fillRect(-10, 12, 4, 4);
      ctx.fillRect(4, 12, 4, 4);
      // Body
      ctx.fillStyle = '#00aa00';
      ctx.fillRect(-3, -10, 6, 18);
      // Head
      ctx.fillStyle = '#f5f5dc';
      ctx.fillRect(-4, -18, 8, 10);
      // Arms out
      ctx.strokeStyle = '#f5f5dc';
      ctx.lineWidth = 2;
      const armWave = Math.sin(wobblePhase * 5) * 6;
      ctx.beginPath(); ctx.moveTo(-3, -8); ctx.lineTo(-12 + armWave, -2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(3, -8); ctx.lineTo(12 - armWave, -2); ctx.stroke();
      break;
    }
    case 'cat': {
      // Cat body
      ctx.fillStyle = '#ff8800';
      ctx.fillRect(-7, -4, 12, 8);
      // Head
      ctx.fillRect(7, -6, 7, 7);
      // Ears
      ctx.fillStyle = '#ff8800';
      ctx.beginPath();
      ctx.moveTo(8, -6); ctx.lineTo(9, -10); ctx.lineTo(11, -6); ctx.fill();
      ctx.moveTo(11, -6); ctx.lineTo(12, -10); ctx.lineTo(14, -6); ctx.fill();
      // Tail
      ctx.strokeStyle = '#ff8800';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-7, -2);
      ctx.quadraticCurveTo(-12, -8 + Math.sin(wobblePhase * 5) * 4, -10, -4);
      ctx.stroke();
      // Legs
      ctx.fillStyle = '#ff8800';
      const pounce = Math.sin(wobblePhase * 8) * 2;
      ctx.fillRect(-4, 4, 3, 3 + pounce);
      ctx.fillRect(2, 4, 3, 3 - pounce);
      ctx.fillRect(8, 4, 3, 3 + pounce);
      break;
    }
  }

  ctx.restore();
}

// ─── House sprite ──────────────────────────────────────────────────────────

export function drawHouse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  subscriber: boolean,
  delivered: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);

  // House body
  ctx.fillStyle = color;
  ctx.fillRect(0, 10, 60, 34);

  // Roof (triangle)
  ctx.fillStyle = '#5d3a1a';
  ctx.beginPath();
  ctx.moveTo(-4, 10);
  ctx.lineTo(30, -4);
  ctx.lineTo(64, 10);
  ctx.closePath();
  ctx.fill();

  // Door
  ctx.fillStyle = '#3d1f0a';
  ctx.fillRect(24, 26, 12, 18);

  // Window
  ctx.fillStyle = delivered ? '#ffe60077' : '#88ccff88';
  ctx.fillRect(6, 18, 10, 8);
  ctx.fillRect(44, 18, 10, 8);

  // Mailbox
  const mailboxColor = subscriber ? '#50fa7b' : '#ff5555';
  ctx.fillStyle = mailboxColor;
  ctx.fillRect(10, 40, 12, 8);
  // Mailbox post
  ctx.fillStyle = '#8B4513';
  ctx.fillRect(14, 44, 4, 6);

  // Doorstep
  ctx.fillStyle = '#999';
  ctx.fillRect(22, 42, 16, 4);

  // Delivered paper on doorstep
  if (delivered) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(28, 41, 6, 2);
  }

  ctx.restore();
}

// ─── Paper in flight ───────────────────────────────────────────────────────

export function drawPaper(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
): void {
  ctx.fillStyle = '#fff';
  // Folded paper look
  ctx.fillRect(x - 4, y - 2, 8, 4);
  ctx.strokeStyle = '#ddd';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 4, y - 2, 8, 4);
}

// ─── Sky and street background ──────────────────────────────────────────────

export function drawSky(ctx: CanvasRenderingContext2D): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, 120);
  gradient.addColorStop(0, '#4a90d9');
  gradient.addColorStop(1, '#87CEEB');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 640, 120);
}

export function drawStreet(ctx: CanvasRenderingContext2D, scrollOffset = 0): void {
  // Sidewalks
  ctx.fillStyle = '#b0b0b0';
  ctx.fillRect(0, 120, 640, 360);

  // Left sidewalk
  ctx.fillStyle = '#c0c0c0';
  ctx.fillRect(20, 120, 60, 360);

  // Right sidewalk
  ctx.fillStyle = '#c0c0c0';
  ctx.fillRect(560, 120, 60, 360);

  // Street surface
  ctx.fillStyle = '#555';
  ctx.fillRect(80, 120, 480, 360);

  // Center line dashes — scroll with the world so the road feels alive.
  // World moves up as scrollOffset grows (matching house motion), so dashes
  // shift up by (offset % period). One extra period of dashes is drawn above
  // the curb and clipped to keep the bottom continuously filled.
  ctx.fillStyle = '#ffe600';
  const dashPeriod = 40;
  const dashH = 20;
  const yShift = ((scrollOffset % dashPeriod) + dashPeriod) % dashPeriod;
  for (let sy = 120 - yShift; sy < 480; sy += dashPeriod) {
    const top = Math.max(120, sy);
    const bottom = Math.min(480, sy + dashH);
    if (bottom > top) ctx.fillRect(316, top, 8, bottom - top);
  }

  // Curbs
  ctx.fillStyle = '#999';
  ctx.fillRect(80, 120, 4, 360);
  ctx.fillRect(556, 120, 4, 360);
}
