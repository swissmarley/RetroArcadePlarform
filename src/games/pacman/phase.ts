export type PhaseMode = 'scatter' | 'chase';

export interface PhaseState {
  level: number;
  mode: PhaseMode;
  segmentIndex: number;
  scheduleElapsedMs: number;
  /** Frightened countdown. While > 0, the schedule clock is paused. */
  frightenedMs: number;
  /** True for exactly one frame after a scatter↔chase transition. */
  justReversed: boolean;
}

interface Segment { mode: PhaseMode; durationMs: number | 'inf'; }

function scheduleFor(level: number): Segment[] {
  if (level === 1) {
    return [
      { mode: 'scatter', durationMs: 7000 },
      { mode: 'chase',   durationMs: 20000 },
      { mode: 'scatter', durationMs: 7000 },
      { mode: 'chase',   durationMs: 20000 },
      { mode: 'scatter', durationMs: 5000 },
      { mode: 'chase',   durationMs: 20000 },
      { mode: 'scatter', durationMs: 5000 },
      { mode: 'chase',   durationMs: 'inf' },
    ];
  }
  if (level <= 4) {
    return [
      { mode: 'scatter', durationMs: 7000 },
      { mode: 'chase',   durationMs: 20000 },
      { mode: 'scatter', durationMs: 7000 },
      { mode: 'chase',   durationMs: 20000 },
      { mode: 'scatter', durationMs: 5000 },
      { mode: 'chase',   durationMs: 1033000 },
      { mode: 'scatter', durationMs: 17 },
      { mode: 'chase',   durationMs: 'inf' },
    ];
  }
  // L5+
  return [
    { mode: 'scatter', durationMs: 5000 },
    { mode: 'chase',   durationMs: 20000 },
    { mode: 'scatter', durationMs: 5000 },
    { mode: 'chase',   durationMs: 20000 },
    { mode: 'scatter', durationMs: 5000 },
    { mode: 'chase',   durationMs: 1037000 },
    { mode: 'scatter', durationMs: 17 },
    { mode: 'chase',   durationMs: 'inf' },
  ];
}

export function makePhase(level: number): PhaseState {
  const sched = scheduleFor(level);
  return {
    level,
    mode: sched[0]!.mode,
    segmentIndex: 0,
    scheduleElapsedMs: 0,
    frightenedMs: 0,
    justReversed: false,
  };
}

/**
 * Advance phase by dtMs.
 * - If frightened, decrement frightened first; overflow goes to the schedule.
 * - Otherwise advance schedule; set justReversed on each scatter↔chase transition.
 */
export function advancePhase(p: PhaseState, dtMs: number): PhaseState {
  let frightenedMs = p.frightenedMs;
  let dt = dtMs;

  if (frightenedMs > 0) {
    if (frightenedMs >= dt) {
      return { ...p, frightenedMs: frightenedMs - dt, justReversed: false };
    }
    dt -= frightenedMs;
    frightenedMs = 0;
  }

  const sched = scheduleFor(p.level);
  let { segmentIndex, scheduleElapsedMs, mode } = p;
  let justReversed = false;

  while (dt > 0) {
    const seg = sched[segmentIndex]!;
    if (seg.durationMs === 'inf') {
      scheduleElapsedMs += dt;
      dt = 0;
      break;
    }
    const remaining = seg.durationMs - scheduleElapsedMs;
    if (dt < remaining) {
      scheduleElapsedMs += dt;
      dt = 0;
    } else {
      dt -= remaining;
      segmentIndex += 1;
      scheduleElapsedMs = 0;
      const next = sched[segmentIndex]!;
      if (next.mode !== mode) {
        mode = next.mode;
        justReversed = true;
      }
    }
  }

  return { ...p, mode, segmentIndex, scheduleElapsedMs, frightenedMs, justReversed };
}

export function startFrightened(p: PhaseState, ms: number): PhaseState {
  return { ...p, frightenedMs: ms, justReversed: false };
}

export function isFrightened(p: PhaseState): boolean {
  return p.frightenedMs > 0;
}
