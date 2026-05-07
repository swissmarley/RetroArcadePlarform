import {
  PLUNGER_CHARGE_MS, PLUNGER_VMAX,
  TILT_WINDOW_MS, TILT_WARN, TILT_TILT,
  BONUS_BASE, BALL_R, PF_W,
  type GameState,
} from './entities.js';
import type { FixtureEvent } from './simulation.js';

export function plungerCharge(s: GameState, dtMs: number): void {
  if (!s.plunger.charging) return;
  const rate = 1 / PLUNGER_CHARGE_MS;
  s.plunger.charge = Math.min(s.plunger.ceiling, s.plunger.charge + rate * dtMs);
}

export function plungerRelease(s: GameState): number {
  const c = s.plunger.charge;
  s.plunger.charge = 0;
  s.plunger.charging = false;
  if (c < 0.25) {
    return PLUNGER_VMAX * 0.18 * (c / 0.25);
  }
  return PLUNGER_VMAX * c;
}

export function applyNudge(s: GameState, dir: 'left' | 'right' | 'up', magnitude: number): void {
  s.nudge.history.push({ tMs: s.tMs, magnitude });
  const dx = dir === 'left' ? -magnitude * 0.8 : dir === 'right' ? magnitude * 0.8 : 0;
  const dy = dir === 'up' ? -magnitude * 0.6 : 0;
  for (const ball of s.balls) {
    ball.vel.x += dx;
    ball.vel.y += dy;
  }
  s.nudge.shakeOffset = { x: dx > 0 ? 2 : dx < 0 ? -2 : 0, y: dy < 0 ? -2 : 0 };
  const total = s.nudge.history
    .filter(h => s.tMs - h.tMs <= TILT_WINDOW_MS)
    .reduce((sum, h) => sum + h.magnitude, 0);
  if (total > TILT_TILT) {
    s.nudge.tilted = true;
    s.sfxQueue.push('tilt');
  } else if (total > TILT_WARN) {
    s.nudge.warnUntilMs = s.tMs + 600;
    s.sfxQueue.push('tilt-warning');
  }
}

export function tickTilt(s: GameState, _dtMs: number): void {
  s.nudge.history = s.nudge.history.filter(h => s.tMs - h.tMs <= TILT_WINDOW_MS);
  if (s.nudge.shakeOffset.x !== 0 || s.nudge.shakeOffset.y !== 0) {
    s.nudge.shakeOffset = { x: 0, y: 0 };
  }
  void _dtMs;
}

export function processFixtureEvents(s: GameState, events: FixtureEvent[]): void {
  if (s.nudge.tilted) {
    return;
  }

  for (const ev of events) {
    switch (ev.type) {
      case 'bumper-hit':
        s.score += 100;
        s.sfxQueue.push('bumper');
        break;
      case 'slingshot-hit':
        s.score += 10;
        s.sfxQueue.push('slingshot');
        break;
      case 'drop-target-hit': {
        s.score += 500;
        s.sfxQueue.push('drop-target');
        // Mark this target down (simulation already does this, but defensive)
        const tgt = s.fixtures.dropTargets.find(d => d.id === ev.id);
        if (tgt) tgt.down = true;
        const allDown = s.fixtures.dropTargets.every(t => t.down);
        if (allDown) {
          s.score += s.multiball.active ? 25000 : 5000;
          s.bonus.bankClears++;
          s.multiplier = nextMultiplier(s.multiplier);
          for (const t of s.fixtures.dropTargets) t.down = false;
          s.sfxQueue.push(s.multiball.active ? 'jackpot' : 'drop-target');
        }
        break;
      }
      case 'flipper-hit':
        s.sfxQueue.push('flipper');
        break;
      case 'wall-hit':
        break;
    }
  }
}

function nextMultiplier(m: 1 | 2 | 3 | 5): 1 | 2 | 3 | 5 {
  if (m === 1) return 2;
  if (m === 2) return 3;
  return 5;
}
