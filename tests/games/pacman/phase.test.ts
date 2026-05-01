import { describe, it, expect } from 'vitest';
import { makePhase, advancePhase, startFrightened, isFrightened, type PhaseState } from '../../../src/games/pacman/phase.js';

describe('phase schedule level 1', () => {
  it('starts in scatter, transitions to chase at 7s', () => {
    let p = makePhase(1);
    expect(p.mode).toBe('scatter');
    p = advancePhase(p, 6999);
    expect(p.mode).toBe('scatter');
    p = advancePhase(p, 2);
    expect(p.mode).toBe('chase');
    expect(p.justReversed).toBe(true);
  });

  it('after L1 sequence reaches indefinite chase', () => {
    let p = makePhase(1);
    // 7+20+7+20+5+20+5 = 84 seconds of non-infinite segments
    p = advancePhase(p, (7 + 20 + 7 + 20 + 5 + 20 + 5) * 1000 + 10);
    expect(p.mode).toBe('chase');
    p = advancePhase(p, 60000);
    expect(p.mode).toBe('chase');
  });
});

describe('frightened overlay', () => {
  it('does not consume scatter/chase elapsed time', () => {
    let p = makePhase(1);
    p = advancePhase(p, 1000);
    expect(p.scheduleElapsedMs).toBe(1000);
    p = startFrightened(p, 6000);
    p = advancePhase(p, 3000);
    expect(p.scheduleElapsedMs).toBe(1000); // schedule paused
    expect(p.frightenedMs).toBe(3000);
    p = advancePhase(p, 4000); // 3000ms clears fright, 1000ms overflows to schedule
    expect(p.frightenedMs).toBe(0);
    expect(p.scheduleElapsedMs).toBe(2000); // 1000 + 1000 overflow
  });
});

describe('justReversed flag', () => {
  it('clears on the next advance', () => {
    let p = makePhase(1);
    p = advancePhase(p, 7001);
    expect(p.justReversed).toBe(true);
    p = advancePhase(p, 16);
    expect(p.justReversed).toBe(false);
  });
});

describe('isFrightened', () => {
  it('true when frightenedMs > 0', () => {
    let p = makePhase(1);
    expect(isFrightened(p)).toBe(false);
    p = startFrightened(p, 5000);
    expect(isFrightened(p)).toBe(true);
  });
});
