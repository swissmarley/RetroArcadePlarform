import { describe, it, expect, beforeEach } from 'vitest';
import { HighScores } from '../../src/persistence/HighScores.js';

describe('HighScores', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns empty list initially', () => {
    const h = new HighScores();
    expect(h.get('breakout')).toEqual([]);
  });

  it('submits a score and reads it back', () => {
    const h = new HighScores();
    h.submit('breakout', 100, 'AAA');
    const list = h.get('breakout');
    expect(list).toHaveLength(1);
    expect(list[0]?.score).toBe(100);
    expect(list[0]?.initials).toBe('AAA');
  });

  it('keeps scores sorted descending and caps at 10', () => {
    const h = new HighScores();
    for (let i = 1; i <= 12; i++) h.submit('breakout', i * 10, 'XYZ');
    const list = h.get('breakout');
    expect(list).toHaveLength(10);
    expect(list[0]?.score).toBe(120);
    expect(list[9]?.score).toBe(30);
  });

  it('qualifies any score until top-10 is full', () => {
    const h = new HighScores();
    expect(h.qualifies('breakout', 1)).toBe(true);
    for (let i = 0; i < 10; i++) h.submit('breakout', 100, 'AAA');
    expect(h.qualifies('breakout', 99)).toBe(false);
    expect(h.qualifies('breakout', 100)).toBe(false);
    expect(h.qualifies('breakout', 101)).toBe(true);
  });

  it('persists across instances via localStorage', () => {
    const h1 = new HighScores();
    h1.submit('breakout', 500, 'ZZT');
    const h2 = new HighScores();
    expect(h2.get('breakout')[0]?.score).toBe(500);
  });

  it('isolates scores per gameId', () => {
    const h = new HighScores();
    h.submit('breakout', 100, 'BBB');
    h.submit('snake', 50, 'SSS');
    expect(h.get('breakout')).toHaveLength(1);
    expect(h.get('snake')).toHaveLength(1);
    expect(h.get('snake')[0]?.score).toBe(50);
  });

  it('falls back to in-memory store when localStorage write throws', () => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new Error('quota'); };
    const h = new HighScores();
    h.submit('breakout', 42, 'LOC');
    expect(h.get('breakout')[0]?.score).toBe(42);
    expect(h.persistenceFailed).toBe(true);
    Storage.prototype.setItem = original;
  });
});
