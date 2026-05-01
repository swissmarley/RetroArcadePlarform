import { describe, it, expect } from 'vitest';
import { levelConfig } from '../../../src/games/pacman/level.js';

describe('levelConfig L1', () => {
  const c = levelConfig(1);
  it('canonical speeds and timings', () => {
    expect(c.pacSpeedPct).toBe(80);
    expect(c.pacFrightSpeedPct).toBe(90);
    expect(c.ghostSpeedPct).toBe(75);
    expect(c.ghostFrightSpeedPct).toBe(50);
    expect(c.ghostTunnelSpeedPct).toBe(40);
    expect(c.frightenedMs).toBe(6000);
    expect(c.frightenedFlashes).toBe(5);
    expect(c.elroy1DotsLeft).toBe(20);
    expect(c.elroy1SpeedPct).toBe(80);
    expect(c.elroy2DotsLeft).toBe(10);
    expect(c.elroy2SpeedPct).toBe(85);
    expect(c.fruit.kind).toBe('cherry');
    expect(c.fruit.score).toBe(100);
    expect(c.releaseDots.inky).toBe(30);
    expect(c.releaseDots.clyde).toBe(60);
  });
});

describe('levelConfig L2', () => {
  const c = levelConfig(2);
  it('updates fruit, drops Inky release to 0', () => {
    expect(c.pacSpeedPct).toBe(90);
    expect(c.fruit.kind).toBe('strawberry');
    expect(c.fruit.score).toBe(300);
    expect(c.releaseDots.inky).toBe(0);
    expect(c.releaseDots.clyde).toBe(50);
  });
});

describe('levelConfig L5', () => {
  const c = levelConfig(5);
  it('peach fruit at 700 (apple), clyde release 0', () => {
    expect(c.fruit.kind).toBe('apple');
    expect(c.fruit.score).toBe(700);
    expect(c.releaseDots.clyde).toBe(0);
  });
});

describe('levelConfig L9 / L19', () => {
  it('L9 uses galaxian/2000', () => {
    const c = levelConfig(9);
    expect(c.fruit.kind).toBe('galaxian');
    expect(c.fruit.score).toBe(2000);
  });
  it('L19 has 0 frightened ms', () => {
    const c = levelConfig(19);
    expect(c.frightenedMs).toBe(0);
    expect(c.frightenedFlashes).toBe(0);
  });
});
