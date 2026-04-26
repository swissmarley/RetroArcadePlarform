import type { ScoreEntry } from '../runtime/GameModule.js';

const TOP_N = 10;
const KEY_PREFIX = 'arcade.scores.';

export class HighScores {
  persistenceFailed = false;
  private memory = new Map<string, ScoreEntry[]>();

  get(gameId: string): ScoreEntry[] {
    if (this.persistenceFailed) return this.memory.get(gameId) ?? [];
    try {
      const raw = localStorage.getItem(KEY_PREFIX + gameId);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as ScoreEntry[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  qualifies(gameId: string, score: number): boolean {
    const list = this.get(gameId);
    if (list.length < TOP_N) return true;
    const lowest = list[list.length - 1]?.score ?? 0;
    return score > lowest;
  }

  submit(gameId: string, score: number, initials: string): void {
    const list = this.get(gameId).slice();
    list.push({ score, initials: initials.slice(0, 3).toUpperCase(), at: Date.now() });
    list.sort((a, b) => b.score - a.score);
    list.length = Math.min(TOP_N, list.length);
    this.write(gameId, list);
  }

  private write(gameId: string, list: ScoreEntry[]): void {
    if (!this.persistenceFailed) {
      try {
        localStorage.setItem(KEY_PREFIX + gameId, JSON.stringify(list));
        return;
      } catch {
        this.persistenceFailed = true;
      }
    }
    this.memory.set(gameId, list);
  }
}
