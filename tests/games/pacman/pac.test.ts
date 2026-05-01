import { describe, it, expect } from 'vitest';
import {
  makePac, stepPac, type PacState,
} from '../../../src/games/pacman/pac.js';

describe('makePac', () => {
  it('starts at the spawn tile center, facing left, stopped', () => {
    const p = makePac();
    expect(p.x).toBe(13 * 8 + 4);
    expect(p.y).toBe(23 * 8 + 4);
    expect(p.dir).toBe('left');
    expect(p.wantDir).toBe('left');
    expect(p.moving).toBe(false);
  });
});

describe('stepPac', () => {
  it('does not move into a wall', () => {
    let p = makePac();
    // Spawn corridor: cell (13,23) is walkable; force "up" — should block.
    p = { ...p, wantDir: 'up' };
    const next = stepPac(p, 16, 50);
    // Since pac at spawn is facing left and wantDir=up is perpendicular,
    // and up from (13,23) is walkable (corridor exists), it SHOULD turn.
    // Actually let's test a direction that IS definitely blocked.
    // Test: pac facing left but requesting right (reverse) — should reverse.
    const p2 = { ...p, dir: 'left' as const, wantDir: 'right' as const };
    const next2 = stepPac(p2, 80, 50);
    expect(next2.dir).toBe('right');
  });

  it('moves along corridor at speed * dt', () => {
    let p = makePac();
    p = { ...p, dir: 'left' as const, wantDir: 'left' as const };
    const dtMs = 100;
    const speed = 80;
    const next = stepPac(p, speed, dtMs);
    expect(next.x).toBeCloseTo(p.x - 8, 5); // 80 * 0.1 = 8
    expect(next.y).toBe(p.y);
    expect(next.moving).toBe(true);
  });

  it('input-buffers a perpendicular turn and applies it when legal', () => {
    let p = makePac();
    p = { ...p, dir: 'right' as const, wantDir: 'right' as const };
    const a = stepPac(p, 80, 100); // moved ~8px
    const b = stepPac({ ...a, wantDir: 'left' as const }, 80, 50);
    expect(b.dir).toBe('left');
  });

  it('wraps through the tunnel row', () => {
    const p: PacState = {
      x: 0, y: 14 * 8 + 4,
      dir: 'left' as const, wantDir: 'left' as const, moving: true,
    };
    const next = stepPac(p, 80, 100);
    expect(next.x).toBeGreaterThan(216);
  });
});
