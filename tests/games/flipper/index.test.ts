import { describe, expect, it } from 'vitest';
import { advanceFrame, drainAndProgress } from '../../../src/games/flipper/index.js';
import { createInitialState, type GameState } from '../../../src/games/flipper/entities.js';

describe('drainAndProgress', () => {
  it('removes drained balls and decrements ball count when last drains', () => {
    const s = createInitialState(0);
    s.balls = [
      { pos: { x: 100, y: 1000 }, vel: { x: 0, y: 0 }, radius: 7, alive: true },
    ];
    s.phase = { kind: 'inPlay' };
    drainAndProgress(s);
    expect(s.balls.length).toBe(0);
    expect((s.phase as GameState['phase']).kind).toBe('bonusCount');
  });

  it('progresses to gameOver after 3 balls', () => {
    const s = createInitialState(0);
    s.ball = 3;
    s.balls = [{ pos: { x: 0, y: 1000 }, vel: { x: 0, y: 0 }, radius: 7, alive: true }];
    s.phase = { kind: 'inPlay' };
    drainAndProgress(s);
    s.bonus.countingDown = false;
    advanceFrame(s, 16, { left: false, right: false, plunger: false, nudge: 'none', start: false });
    expect((s.phase as GameState['phase']).kind).toBe('gameOver');
  });
});
