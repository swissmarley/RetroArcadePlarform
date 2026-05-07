# Retro Flipper Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Williams/Bally solid-state-era pinball ("flipper") game to the Retro Arcade Platform with multiball, drop targets, tilt, and authentic flipper-feel physics.

**Architecture:** New module at `src/games/flipper/` implementing the platform's `GameModule` interface. Custom analytical 2D physics (swept circle vs line-segment / circle / rotating-segment). Table is a portrait inset on the 640×480 landscape canvas, with cabinet-style bezels for DMD and indicator lights. Score events are emitted as a stream from `rules.ts` and consumed by audio + render layers — rules code never imports either.

**Tech Stack:** TypeScript, Vite, Vitest, plain `<canvas>` 2D context. No new runtime dependencies.

**Spec:** [docs/superpowers/specs/2026-05-07-retro-flipper-design.md](../specs/2026-05-07-retro-flipper-design.md)

---

## File Structure

**Created:**
- `src/games/flipper/index.ts` — `GameModule` + `GameInstance` (lifecycle, lives, scoring)
- `src/games/flipper/entities.ts` — types, constants, factory for initial `GameState`
- `src/games/flipper/table.ts` — static table geometry (segments, arcs, fixture positions)
- `src/games/flipper/physics.ts` — pure primitives: vec2 helpers, swept collisions, reflection
- `src/games/flipper/flippers.ts` — flipper kinematics + ball impulse on contact (imports physics)
- `src/games/flipper/simulation.ts` — frame integrator: ball stepping with fixtures + flippers + trigger detection (imports both physics and flippers)
- `src/games/flipper/rules.ts` — score events, multiplier, multiball, tilt, bonus countdown
- `src/games/flipper/render.ts` — playfield, fixtures, lights, balls, DMD panel, bezels
- `src/games/flipper/attract.ts` — deterministic demo loop

**Module dependency graph (acyclic):**
```
entities ← table
entities ← physics
entities, physics ← flippers
entities, physics, flippers ← simulation
entities, physics ← rules         (rules imports FixtureEvent / TriggerEvent types from physics)
entities, simulation, rules, flippers ← index
entities, render, index ← attract
```
- `tests/games/flipper/physics.test.ts`
- `tests/games/flipper/flippers.test.ts`
- `tests/games/flipper/rules.test.ts`
- `tests/games/flipper/index.test.ts`

**Modified:**
- `src/runtime/GameModule.ts` — extend `SfxName` union with pinball SFX names
- `src/audio/ChiptuneAudio.ts` — synthesise the new SFX
- `src/shell/App.ts` — register the `flipper` module
- `src/shell/cabinet/thumbnails.ts` — add the `flipper` thumbnail

---

## Conventions and Shared Constants (used throughout)

These will be defined in `src/games/flipper/entities.ts` (Task 2). Listed here for plan-reading reference:

```ts
export const CANVAS_W = 640;
export const CANVAS_H = 480;

// Playfield inset (portrait) within the landscape canvas
export const PF_X = 140;
export const PF_Y = 56;
export const PF_W = 360;
export const PF_H = 424;

// DMD strip
export const DMD_H = 56;

// Ball
export const BALL_R = 7;

// Physics tuning
export const GRAVITY = 900;          // px/s² downward
export const SUBSTEPS_BASE = 4;
export const SUBSTEPS_MAX = 8;
export const V_HIGH = 600;           // px/s — substep escalation threshold
export const V_ROLL = 30;            // px/s — rolling-friction kicks in below
export const V_CRADLE = 40;          // px/s — cradle-clamp threshold
export const ROLL_FRICTION = 60;     // px/s² when |v| < V_ROLL
export const AIR_DRAG = 0.0002;      // quadratic coefficient

// Flipper geometry (playfield-local)
export const FLIPPER_LEN = 50;
export const FLIPPER_THICKNESS = 7;
export const FLIPPER_REST_DEG = 25;   // degrees below horizontal (tip down)
export const FLIPPER_ACTIVE_DEG = 30; // degrees above horizontal (tip up)
export const FLIPPER_OMEGA = 22;      // rad/s angular velocity cap
export const FLIPPER_RESTITUTION = 0.55;
export const FLIPPER_FRICTION = 0.35; // tangential blend factor

// Bumpers / slingshots
export const POP_RESTITUTION = 0.7;
export const POP_KICK_MAX = 350;     // px/s outward kick at low speeds
export const POP_KICK_VREF = 500;    // ref speed for kick scaling
export const SLING_KICK_MAX = 280;

// Plunger
export const PLUNGER_CHARGE_MS = 1200;
export const PLUNGER_VMAX = 1100;    // px/s upward at full charge

// Tilt
export const TILT_WINDOW_MS = 800;
export const TILT_WARN = 220;
export const TILT_TILT = 600;

// Game flow
export const BALLS_PER_GAME = 3;
export const BONUS_BASE = 1000;      // pts per bonus unit
```

Vec2 type used throughout:

```ts
export type Vec2 = { x: number; y: number };
```

---

### Task 1: Module skeleton, SfxName extensions, registration

Wire a do-nothing `flipper` module into the platform so subsequent tasks have a place to grow. Renders a black playfield with the title.

**Files:**
- Create: `src/games/flipper/entities.ts` (constants only for now)
- Create: `src/games/flipper/index.ts` (skeleton)
- Modify: `src/runtime/GameModule.ts:11-29` (extend `SfxName`)
- Modify: `src/shell/App.ts` (register module)
- Modify: `src/shell/cabinet/thumbnails.ts` (placeholder thumbnail)
- Test: none yet (pure boilerplate)

- [ ] **Step 1.1: Add the constants module**

Create `src/games/flipper/entities.ts` with the full constants block from "Conventions and Shared Constants" above, plus this minimal state shape:

```ts
export interface GameState {
  score: number;
  highScore: number;
  ball: number;          // current ball number, 1..BALLS_PER_GAME
  multiplier: 1 | 2 | 3 | 5;
  phase: { kind: 'idle' } | { kind: 'gameOver'; remainingMs: number };
}

export function createInitialState(highScore: number): GameState {
  return {
    score: 0,
    highScore,
    ball: 1,
    multiplier: 1,
    phase: { kind: 'idle' },
  };
}
```

- [ ] **Step 1.2: Extend the SfxName union**

In `src/runtime/GameModule.ts`, modify the `SfxName` union (currently lines 11–29) to add the pinball entries. Final union should be:

```ts
export type SfxName =
  | 'nav-blip'
  | 'nav-deny'
  | 'start-game'
  | 'paddle-bounce'
  | 'wall-bounce'
  | 'brick-break'
  | 'life-lost'
  | 'gameover'
  | 'highscore'
  | 'tetris-clear'
  | 'pac-chomp'
  | 'pac-eat-ghost'
  | 'pac-eat-fruit'
  | 'pac-power'
  | 'paper-throw'
  | 'paper-hit'
  | 'paper-miss'
  | 'bike-crash'
  | 'flipper'
  | 'bumper'
  | 'slingshot'
  | 'drop-target'
  | 'spinner'
  | 'lock-saucer'
  | 'multiball-start'
  | 'jackpot'
  | 'tilt-warning'
  | 'tilt'
  | 'plunger-release'
  | 'bonus-count';
```

- [ ] **Step 1.3: Add a temporary no-op SFX handler so audio doesn't throw**

Open `src/audio/ChiptuneAudio.ts` and find the `play(name: SfxName)` method's switch statement. Add a `default:` branch (or extend the existing one) so unrecognised names are silently ignored. If a `default` already exists, do nothing here. (Real synthesis is added in Task 15.)

```ts
default:
  return; // unknown sfx — ignore (synthesis added in later task)
```

- [ ] **Step 1.4: Skeleton `index.ts`**

Create `src/games/flipper/index.ts`:

```ts
import type {
  GameModule, GameInstance, GameHost, Services, InputFrame,
} from '../../runtime/GameModule.js';
import { CANVAS_W, CANVAS_H, createInitialState, type GameState } from './entities.js';

class FlipperInstance implements GameInstance {
  private state: GameState;
  private paused = false;

  constructor(_host: GameHost, services: Services) {
    const high = services.scores.get()[0]?.score ?? 0;
    this.state = createInitialState(high);
    services.audio.play('start-game');
  }

  tick(_dtMs: number, _input: InputFrame): void {
    if (this.paused) return;
  }

  render(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#FF2A6D';
    ctx.font = '24px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('FLIPPER', CANVAS_W / 2, CANVAS_H / 2);
    ctx.textAlign = 'start';
  }

  pause(): void { this.paused = true; }
  resume(): void { this.paused = false; }
  teardown(): void {}
}

const flipper: GameModule = {
  meta: {
    id: 'flipper',
    title: 'FLIPPER',
    paletteHint: ['#0A0014', '#FF2A6D', '#05D9E8', '#FFE66D'],
  },
  mount(host, services) { return new FlipperInstance(host, services); },
};

export default flipper;
```

- [ ] **Step 1.5: Register in `App.ts`**

Open `src/shell/App.ts`. Find where existing modules are imported and added to the games array (look for `frogger`, `paperboy`, etc. imports). Add the same two-line treatment for `flipper`:

```ts
import flipper from '../games/flipper/index.js';
// …in the games registration array, alongside the other entries:
flipper,
```

Maintain whatever ordering (alphabetical, lineup, etc.) the existing file uses.

- [ ] **Step 1.6: Placeholder thumbnail**

Open `src/shell/cabinet/thumbnails.ts`. Find the existing thumbnails map / switch (look for `frogger` to model after). Add a minimal placeholder for `flipper` — a dark rect with the title; the polished thumbnail comes in Task 17:

```ts
flipper: (ctx, w, h) => {
  ctx.fillStyle = '#0A0014';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#FF2A6D';
  ctx.font = `${Math.floor(h * 0.18)}px "Press Start 2P", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FLIPPER', w / 2, h / 2);
  ctx.textAlign = 'start';
  ctx.textBaseline = 'alphabetic';
},
```

(Adjust the registration shape — function vs entry — to whatever pattern the file already uses.)

- [ ] **Step 1.7: Verify and commit**

Run:
```bash
npm run typecheck
npm run dev
```

Open the cabinet, navigate to `FLIPPER`, launch — confirm it loads to a black screen with "FLIPPER" centred and you can quit back to the cabinet.

```bash
git add src/games/flipper src/runtime/GameModule.ts src/audio/ChiptuneAudio.ts src/shell/App.ts src/shell/cabinet/thumbnails.ts
git commit -m "feat(flipper): register module skeleton in cabinet"
```

---

### Task 2: Table geometry and full game-state types

Define every fixture's geometry and add the full `GameState` (balls, fixtures, lights). Pure data; no behaviour.

**Files:**
- Modify: `src/games/flipper/entities.ts` (full state types)
- Create: `src/games/flipper/table.ts` (static geometry)

- [ ] **Step 2.1: Expand `entities.ts` types**

Replace the minimal state in `entities.ts` with the full set of types. Append (do not remove the existing constants):

```ts
export type Vec2 = { x: number; y: number };

export type LightState = 'off' | 'on' | 'flash';

export interface Ball {
  pos: Vec2;
  vel: Vec2;
  radius: number;
  alive: boolean;
}

export interface Flipper {
  pivot: Vec2;        // playfield-local
  side: 'left' | 'right';
  angleRad: number;   // current angle, 0 = pointing along +x
  angVel: number;     // rad/s
  restAngleRad: number;
  activeAngleRad: number;
  held: boolean;
}

export interface PopBumper { id: number; pos: Vec2; radius: number; lit: LightState; flashUntilMs: number; }
export interface Slingshot { id: number; a: Vec2; b: Vec2; normal: Vec2; lit: LightState; flashUntilMs: number; }
export interface DropTarget { id: number; a: Vec2; b: Vec2; down: boolean; downUntilNeverReset?: boolean; }
export interface Spinner { id: number; pivot: Vec2; halfLen: number; angleRad: number; angVel: number; }
export interface RolloverLane { id: number; letter: 'B' | 'O' | 'N' | 'U' | 'S'; trigger: { a: Vec2; b: Vec2 }; lit: LightState; }
export interface InlaneTrigger { side: 'left' | 'right'; trigger: { a: Vec2; b: Vec2 }; }
export interface OrbitTrigger { trigger: { a: Vec2; b: Vec2 }; }
export interface SaucerHole { pos: Vec2; radius: number; capturing: boolean; captureUntilMs: number; }

export interface Fixtures {
  staticSegments: { a: Vec2; b: Vec2; restitution: number }[];
  popBumpers: PopBumper[];
  slingshots: Slingshot[];
  dropTargets: DropTarget[];
  spinner: Spinner;
  rolloverLanes: RolloverLane[];
  inlanes: InlaneTrigger[];
  orbit: OrbitTrigger;
  saucer: SaucerHole;
}

export interface PlungerState {
  charging: boolean;
  charge: number;            // 0..1
  ceiling: number;           // 0.9..1.0 randomised per game
}

export interface NudgeState {
  history: { tMs: number; magnitude: number }[];
  shakeOffset: Vec2;
  warnUntilMs: number;
  tilted: boolean;
}

export interface BonusState {
  letters: number;          // 0..5 (BONUS letters lit count)
  bankClears: number;       // count of drop-bank clears this ball
  countingDown: boolean;
  remaining: number;        // pts left to count down
}

export interface MultiballState {
  locks: number;            // 0..2
  orbitsToNextLock: number;
  active: boolean;
  jackpotLit: boolean;
}

export type GamePhase =
  | { kind: 'ready'; remainingMs: number }
  | { kind: 'inPlay' }
  | { kind: 'bonusCount'; remainingMs: number }
  | { kind: 'gameOver'; remainingMs: number };

export interface GameState {
  score: number;
  highScore: number;
  ball: number;
  multiplier: 1 | 2 | 3 | 5;
  balls: Ball[];
  flippers: { left: Flipper; right: Flipper };
  fixtures: Fixtures;
  plunger: PlungerState;
  nudge: NudgeState;
  bonus: BonusState;
  multiball: MultiballState;
  phase: GamePhase;
  tMs: number;
  rngSeed: number;
  sfxQueue: import('../../runtime/GameModule.js').SfxName[];
}
```

Replace `createInitialState` with a stub that calls into `table.ts` (next step):

```ts
import { buildFixtures, buildFlippers } from './table.js';

export function createInitialState(highScore: number): GameState {
  const fixtures = buildFixtures();
  const flippers = buildFlippers();
  return {
    score: 0,
    highScore,
    ball: 1,
    multiplier: 1,
    balls: [],
    flippers,
    fixtures,
    plunger: { charging: false, charge: 0, ceiling: 0.95 },
    nudge: { history: [], shakeOffset: { x: 0, y: 0 }, warnUntilMs: 0, tilted: false },
    bonus: { letters: 0, bankClears: 0, countingDown: false, remaining: 0 },
    multiball: { locks: 0, orbitsToNextLock: 3, active: false, jackpotLit: false },
    phase: { kind: 'ready', remainingMs: 1500 },
    tMs: 0,
    rngSeed: 1,
    sfxQueue: [],
  };
}
```

- [ ] **Step 2.2: Create `table.ts` with geometry**

Create `src/games/flipper/table.ts`. All coordinates are playfield-local (origin at top-left of the 360×424 inset).

```ts
import {
  PF_W, PF_H,
  FLIPPER_LEN, FLIPPER_REST_DEG, FLIPPER_ACTIVE_DEG,
  type Fixtures, type Flipper,
} from './entities.js';

const deg = (d: number) => (d * Math.PI) / 180;

export function buildFlippers(): { left: Flipper; right: Flipper } {
  // Flippers sit just above the bottom of the playfield, framing a central drain.
  const flipperY = PF_H - 50;
  const drainGap = 70;       // pixel gap between the two flipper tips at rest
  const leftPivotX  = PF_W / 2 - drainGap / 2 - FLIPPER_LEN * Math.cos(deg(FLIPPER_REST_DEG));
  const rightPivotX = PF_W / 2 + drainGap / 2 + FLIPPER_LEN * Math.cos(deg(FLIPPER_REST_DEG));

  return {
    left: {
      pivot: { x: leftPivotX, y: flipperY },
      side: 'left',
      // Left flipper at rest: tip points right-and-down (positive x, positive y) -> angle = +REST in screen coords
      angleRad: deg(FLIPPER_REST_DEG),
      angVel: 0,
      restAngleRad: deg(FLIPPER_REST_DEG),
      activeAngleRad: -deg(FLIPPER_ACTIVE_DEG),
      held: false,
    },
    right: {
      pivot: { x: rightPivotX, y: flipperY },
      side: 'right',
      // Right flipper at rest: tip points left-and-down -> angle = 180 - REST
      angleRad: Math.PI - deg(FLIPPER_REST_DEG),
      angVel: 0,
      restAngleRad: Math.PI - deg(FLIPPER_REST_DEG),
      activeAngleRad: Math.PI + deg(FLIPPER_ACTIVE_DEG),
      held: false,
    },
  };
}

export function buildFixtures(): Fixtures {
  // Outer walls: a portrait box with a chamfered top arch, an opening on the right
  // for the shooter lane, and a left/right outlane funnel feeding the drain.
  const wallR = 0.4;  // restitution
  const w = PF_W;
  const h = PF_H;
  const top = 0;

  // Shooter-lane wall (vertical strip on right side from bottom up to ~80px from top)
  const shooterLaneX = w - 22;
  const shooterTopY = 90;

  const staticSegments = [
    // Bottom: leave drain gap ~70px wide centred
    { a: { x: 0, y: h }, b: { x: w / 2 - 35, y: h - 30 }, restitution: wallR },
    { a: { x: w / 2 - 35, y: h - 30 }, b: { x: w / 2 - 35, y: h - 80 }, restitution: wallR },
    { a: { x: w / 2 + 35, y: h - 80 }, b: { x: w / 2 + 35, y: h - 30 }, restitution: wallR },
    { a: { x: w / 2 + 35, y: h - 30 }, b: { x: w, y: h }, restitution: wallR },

    // Outlane / inlane separators (left)
    { a: { x: 12, y: h }, b: { x: 12, y: h - 110 }, restitution: wallR },
    { a: { x: 60, y: h - 80 }, b: { x: 60, y: h - 130 }, restitution: wallR },

    // Outlane / inlane separators (right) — inboard of shooter
    { a: { x: shooterLaneX - 6, y: h }, b: { x: shooterLaneX - 6, y: h - 110 }, restitution: wallR },
    { a: { x: w - 60, y: h - 80 }, b: { x: w - 60, y: h - 130 }, restitution: wallR },

    // Left wall (with top arch chamfer)
    { a: { x: 0, y: h - 110 }, b: { x: 0, y: 60 }, restitution: wallR },
    { a: { x: 0, y: 60 }, b: { x: 60, y: top + 8 }, restitution: wallR },

    // Top
    { a: { x: 60, y: top + 8 }, b: { x: w - 60, y: top + 8 }, restitution: wallR },

    // Right wall + shooter cap
    { a: { x: w - 60, y: top + 8 }, b: { x: w, y: 60 }, restitution: wallR },
    { a: { x: w, y: 60 }, b: { x: w, y: h - 110 }, restitution: wallR },

    // Shooter lane interior
    { a: { x: shooterLaneX, y: h - 110 }, b: { x: shooterLaneX, y: shooterTopY }, restitution: wallR },
    // Lane exit kicker (slope at the top of the shooter that aims the ball into the orbit)
    { a: { x: shooterLaneX, y: shooterTopY }, b: { x: shooterLaneX - 30, y: shooterTopY - 20 }, restitution: wallR },
  ];

  return {
    staticSegments,
    popBumpers: [
      { id: 0, pos: { x: w * 0.32, y: 110 }, radius: 14, lit: 'on', flashUntilMs: 0 },
      { id: 1, pos: { x: w * 0.50, y: 90 },  radius: 14, lit: 'on', flashUntilMs: 0 },
      { id: 2, pos: { x: w * 0.68, y: 110 }, radius: 14, lit: 'on', flashUntilMs: 0 },
    ],
    slingshots: [
      // Left slingshot (above left flipper, angled inward)
      {
        id: 0,
        a: { x: 60,  y: h - 130 },
        b: { x: 110, y: h - 80 },
        normal: { x: 1, y: -1 }, // outward face normal (will be normalised)
        lit: 'on', flashUntilMs: 0,
      },
      {
        id: 1,
        a: { x: w - 110, y: h - 80 },
        b: { x: w - 60,  y: h - 130 },
        normal: { x: -1, y: -1 },
        lit: 'on', flashUntilMs: 0,
      },
    ],
    dropTargets: [
      { id: 0, a: { x: w * 0.30, y: 220 }, b: { x: w * 0.30 + 30, y: 220 }, down: false },
      { id: 1, a: { x: w * 0.45, y: 220 }, b: { x: w * 0.45 + 30, y: 220 }, down: false },
      { id: 2, a: { x: w * 0.60, y: 220 }, b: { x: w * 0.60 + 30, y: 220 }, down: false },
    ],
    spinner: {
      id: 0,
      pivot: { x: 50, y: 180 },
      halfLen: 12,
      angleRad: 0,
      angVel: 0,
    },
    rolloverLanes: [
      { id: 0, letter: 'B', trigger: { a: { x: 75,  y: 30 }, b: { x: 95,  y: 30 } }, lit: 'off' },
      { id: 1, letter: 'O', trigger: { a: { x: 105, y: 30 }, b: { x: 125, y: 30 } }, lit: 'off' },
      { id: 2, letter: 'N', trigger: { a: { x: 135, y: 30 }, b: { x: 155, y: 30 } }, lit: 'off' },
      { id: 3, letter: 'U', trigger: { a: { x: 165, y: 30 }, b: { x: 185, y: 30 } }, lit: 'off' },
      // (5th letter "S" — keep the array length to 4 lanes, label the rolling-bonus lane "S" via inlanes.)
    ],
    inlanes: [
      { side: 'left',  trigger: { a: { x: 30, y: h - 100 }, b: { x: 55, y: h - 100 } } },
      { side: 'right', trigger: { a: { x: w - 55, y: h - 100 }, b: { x: w - 30, y: h - 100 } } },
    ],
    orbit: { trigger: { a: { x: w * 0.50, y: 20 }, b: { x: w * 0.50, y: 40 } } },
    saucer: {
      pos: { x: w - 60, y: 130 },
      radius: 10,
      capturing: false,
      captureUntilMs: 0,
    },
  };
}
```

- [ ] **Step 2.3: Verify typecheck and commit**

```bash
npm run typecheck
```
Expected: PASS.

```bash
git add src/games/flipper/entities.ts src/games/flipper/table.ts
git commit -m "feat(flipper): table geometry, fixtures, and full GameState types"
```

---

### Task 3: Vec2 helpers + swept-circle vs line-segment (TDD)

The first piece of physics. We need swept (continuous) collision between a moving circle (the ball) and a stationary line segment.

**Files:**
- Create: `src/games/flipper/physics.ts`
- Test: `tests/games/flipper/physics.test.ts`

- [ ] **Step 3.1: Write the failing test**

Create `tests/games/flipper/physics.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { sweptCircleSegment } from '../../../src/games/flipper/physics.js';

describe('sweptCircleSegment', () => {
  it('returns null when there is no collision', () => {
    const hit = sweptCircleSegment(
      { x: 0, y: 0 }, { x: 10, y: 0 }, 1,        // start, displacement, radius
      { x: 0, y: 5 }, { x: 10, y: 5 },           // segment a, b
    );
    expect(hit).toBeNull();
  });

  it('detects head-on collision and returns toi in (0,1]', () => {
    const hit = sweptCircleSegment(
      { x: 5, y: 0 }, { x: 0, y: 10 }, 1,        // moving down
      { x: 0, y: 5 }, { x: 10, y: 5 },
    );
    expect(hit).not.toBeNull();
    expect(hit!.toi).toBeGreaterThan(0);
    expect(hit!.toi).toBeLessThanOrEqual(1);
    // Normal should point upward (out of segment toward ball)
    expect(hit!.normal.y).toBeLessThan(-0.99);
  });

  it('does not tunnel a 1-px wall at high speed', () => {
    // Ball at x=5 moving 2000 down, segment at y=100, radius 1, dt=0.1
    const dt = 0.1;
    const v = { x: 0, y: 2000 };
    const hit = sweptCircleSegment(
      { x: 5, y: 0 }, { x: v.x * dt, y: v.y * dt }, 1,
      { x: 0, y: 100 }, { x: 10, y: 100 },
    );
    expect(hit).not.toBeNull();
    expect(hit!.toi).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 3.2: Run the test and verify it fails**

```bash
npx vitest run tests/games/flipper/physics.test.ts
```
Expected: FAIL — `Cannot find module physics.js`.

- [ ] **Step 3.3: Implement `physics.ts` with vec2 helpers + swept circle-segment**

Create `src/games/flipper/physics.ts`:

```ts
import type { Vec2 } from './entities.js';

// ─── Vec2 ───────────────────────────────────────────────────────────────────
export const v2 = {
  add: (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y }),
  sub: (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y }),
  scale: (a: Vec2, s: number): Vec2 => ({ x: a.x * s, y: a.y * s }),
  dot: (a: Vec2, b: Vec2): number => a.x * b.x + a.y * b.y,
  cross: (a: Vec2, b: Vec2): number => a.x * b.y - a.y * b.x,
  len: (a: Vec2): number => Math.hypot(a.x, a.y),
  norm: (a: Vec2): Vec2 => {
    const l = Math.hypot(a.x, a.y);
    return l > 1e-9 ? { x: a.x / l, y: a.y / l } : { x: 0, y: 0 };
  },
  perpLeft: (a: Vec2): Vec2 => ({ x: -a.y, y: a.x }),
};

// ─── Swept circle vs line segment ───────────────────────────────────────────
//
// Returns the earliest impact in t ∈ (0, 1] between a circle starting at `p`
// with displacement `d` and radius `r`, and a stationary line segment a→b.
// Strategy: solve circle-vs-line (infinite line) for entry time, then verify
// the contact point is within the segment; otherwise check circle-vs-endpoint.
export interface SweptHit {
  toi: number;          // 0..1
  point: Vec2;          // contact point
  normal: Vec2;         // unit normal pointing from surface toward circle centre
}

export function sweptCircleSegment(
  p: Vec2, d: Vec2, r: number,
  a: Vec2, b: Vec2,
): SweptHit | null {
  const ab = v2.sub(b, a);
  const abLen = v2.len(ab);
  if (abLen < 1e-9) return null;
  const t = v2.norm(ab);
  // Choose normal n so that (p - a) is on the positive side
  let n: Vec2 = { x: -t.y, y: t.x };
  const sideSign = v2.dot(v2.sub(p, a), n);
  if (sideSign < 0) n = { x: -n.x, y: -n.y };

  // Distance from p to the (oriented) line, minus r (signed)
  const dist0 = v2.dot(v2.sub(p, a), n);             // > 0 = outside in direction of n
  const distVel = v2.dot(d, n);                       // change per unit time

  let lineToi = -1;
  if (Math.abs(distVel) < 1e-9) {
    if (dist0 > r || dist0 < 0) return null;
    lineToi = 0;
  } else {
    // Solve dist0 + distVel * t = r  (entering side from outside)
    lineToi = (r - dist0) / distVel;
    // If the circle is already overlapping (dist0 < r) and moving away (distVel > 0),
    // there is no collision.
    if (lineToi < 0 || lineToi > 1) {
      // Check endpoint collisions instead
      const eA = sweptCircleCircleStatic(p, d, r, a, 0);
      const eB = sweptCircleCircleStatic(p, d, r, b, 0);
      return earlier(eA, eB, t, a, b, n, p, d, r);
    }
  }

  const contactCentre = v2.add(p, v2.scale(d, lineToi));
  const along = v2.dot(v2.sub(contactCentre, a), t);
  if (along >= 0 && along <= abLen) {
    return {
      toi: lineToi,
      point: v2.add(a, v2.scale(t, along)),
      normal: n,
    };
  }
  // Outside the segment span — check endpoint caps
  const eA = sweptCircleCircleStatic(p, d, r, a, 0);
  const eB = sweptCircleCircleStatic(p, d, r, b, 0);
  return earlier(eA, eB, t, a, b, n, p, d, r);
}

function earlier(
  eA: SweptHit | null, eB: SweptHit | null,
  _t: Vec2, _a: Vec2, _b: Vec2, _n: Vec2, _p: Vec2, _d: Vec2, _r: number,
): SweptHit | null {
  if (eA && eB) return eA.toi <= eB.toi ? eA : eB;
  return eA ?? eB;
}

// Sweep circle (radius r, moving d from p) against a stationary point/circle.
// Used here as endpoint-cap helper; full implementation in Task 4.
function sweptCircleCircleStatic(p: Vec2, d: Vec2, r: number, c: Vec2, cr: number): SweptHit | null {
  const m = v2.sub(p, c);
  const radiusSum = r + cr;
  const aQ = v2.dot(d, d);
  if (aQ < 1e-12) return null;
  const bQ = 2 * v2.dot(m, d);
  const cQ = v2.dot(m, m) - radiusSum * radiusSum;
  const disc = bQ * bQ - 4 * aQ * cQ;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  const t = (-bQ - sq) / (2 * aQ);
  if (t < 0 || t > 1) return null;
  const contactCentre = v2.add(p, v2.scale(d, t));
  const n = v2.norm(v2.sub(contactCentre, c));
  return { toi: t, point: v2.add(c, v2.scale(n, cr)), normal: n };
}
```

- [ ] **Step 3.4: Run tests — should pass**

```bash
npx vitest run tests/games/flipper/physics.test.ts
```
Expected: 3 tests pass.

- [ ] **Step 3.5: Commit**

```bash
git add src/games/flipper/physics.ts tests/games/flipper/physics.test.ts
git commit -m "feat(flipper): swept circle-vs-segment collision with vec2 helpers"
```

---

### Task 4: Swept circle-vs-circle + reflection helper (TDD)

Add the public swept-circle vs circle test (used for pop bumpers and saucer rim) and a velocity-reflection helper used by the integration loop.

**Files:**
- Modify: `src/games/flipper/physics.ts`
- Modify: `tests/games/flipper/physics.test.ts`

- [ ] **Step 4.1: Add failing tests**

Append to `tests/games/flipper/physics.test.ts`:

```ts
import { sweptCircleCircle, reflect } from '../../../src/games/flipper/physics.js';

describe('sweptCircleCircle', () => {
  it('returns null when paths do not intersect', () => {
    const hit = sweptCircleCircle({ x: 0, y: 0 }, { x: 10, y: 0 }, 1, { x: 5, y: 10 }, 1);
    expect(hit).toBeNull();
  });

  it('detects head-on circle collision', () => {
    const hit = sweptCircleCircle({ x: 0, y: 0 }, { x: 10, y: 0 }, 1, { x: 5, y: 0 }, 1);
    expect(hit).not.toBeNull();
    expect(hit!.toi).toBeCloseTo(0.3, 1); // contact when centres are 2 apart -> at x=3 -> t=0.3
    expect(hit!.normal.x).toBeLessThan(-0.99);
  });
});

describe('reflect', () => {
  it('flips the normal component and preserves tangential', () => {
    const out = reflect({ x: 1, y: -1 }, { x: 0, y: 1 }, 1);
    expect(out.x).toBeCloseTo(1);
    expect(out.y).toBeCloseTo(1);
  });

  it('applies restitution to normal component only', () => {
    const out = reflect({ x: 1, y: -2 }, { x: 0, y: 1 }, 0.5);
    expect(out.x).toBeCloseTo(1);   // tangential unchanged
    expect(out.y).toBeCloseTo(1);   // 2 * 0.5
  });
});
```

- [ ] **Step 4.2: Run — fail**

```bash
npx vitest run tests/games/flipper/physics.test.ts
```
Expected: FAIL — `sweptCircleCircle` / `reflect` not exported.

- [ ] **Step 4.3: Implement and export**

Append to `src/games/flipper/physics.ts`:

```ts
export function sweptCircleCircle(
  p: Vec2, d: Vec2, r: number,
  c: Vec2, cr: number,
): SweptHit | null {
  const m = v2.sub(p, c);
  const radiusSum = r + cr;
  const aQ = v2.dot(d, d);
  if (aQ < 1e-12) return null;
  const bQ = 2 * v2.dot(m, d);
  const cQ = v2.dot(m, m) - radiusSum * radiusSum;
  const disc = bQ * bQ - 4 * aQ * cQ;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  const t = (-bQ - sq) / (2 * aQ);
  if (t < 0 || t > 1) return null;
  const contactCentre = v2.add(p, v2.scale(d, t));
  const n = v2.norm(v2.sub(contactCentre, c));
  return { toi: t, point: v2.add(c, v2.scale(n, cr)), normal: n };
}

// Reflect velocity v across surface normal n (unit) with restitution e applied
// to the normal component only. Tangential is preserved.
export function reflect(v: Vec2, n: Vec2, e: number): Vec2 {
  const vn = v2.dot(v, n);
  if (vn >= 0) return v;            // already moving away
  const normalPart = v2.scale(n, vn);
  const tangentPart = v2.sub(v, normalPart);
  const reflected = v2.sub(tangentPart, v2.scale(n, vn * e));
  return reflected;
}
```

- [ ] **Step 4.4: Run — pass**

```bash
npx vitest run tests/games/flipper/physics.test.ts
```
Expected: 6 tests pass.

- [ ] **Step 4.5: Commit**

```bash
git add src/games/flipper/physics.ts tests/games/flipper/physics.test.ts
git commit -m "feat(flipper): swept circle-vs-circle and velocity reflection helper"
```

---

### Task 5: Ball integration loop with substepping (TDD)

The frame-level integrator: gravity, drag, substep loop that picks the earliest collision against any static segment / pop bumper, resolves with reflection + restitution, then advances remaining time.

**Files:**
- Modify: `src/games/flipper/physics.ts`
- Modify: `tests/games/flipper/physics.test.ts`

- [ ] **Step 5.1: Failing test**

Append to `physics.test.ts`:

```ts
import { stepBalls } from '../../../src/games/flipper/physics.js';
import type { Ball } from '../../../src/games/flipper/entities.js';

describe('stepBalls', () => {
  it('lets a free-falling ball accelerate under gravity', () => {
    const balls: Ball[] = [{ pos: { x: 100, y: 100 }, vel: { x: 0, y: 0 }, radius: 7, alive: true }];
    stepBalls(balls, 1 / 60, [], []);
    expect(balls[0].vel.y).toBeGreaterThan(0);  // moving down
    expect(balls[0].pos.y).toBeGreaterThan(100);
  });

  it('reflects off a horizontal floor segment without tunneling', () => {
    const balls: Ball[] = [{ pos: { x: 100, y: 50 }, vel: { x: 0, y: 1500 }, radius: 7, alive: true }];
    const floor = [{ a: { x: 0, y: 100 }, b: { x: 200, y: 100 }, restitution: 1.0 }];
    stepBalls(balls, 1 / 60, floor, []);
    expect(balls[0].vel.y).toBeLessThan(0);     // bounced
    expect(balls[0].pos.y).toBeLessThan(100);   // not below floor
  });

  it('does not tunnel through a thin wall at very high speed', () => {
    const balls: Ball[] = [{ pos: { x: 100, y: 0 }, vel: { x: 0, y: 6000 }, radius: 7, alive: true }];
    const floor = [{ a: { x: 0, y: 100 }, b: { x: 200, y: 100 }, restitution: 0.7 }];
    stepBalls(balls, 1 / 60, floor, []);
    expect(balls[0].pos.y).toBeLessThan(100);
  });
});
```

- [ ] **Step 5.2: Run — fail**

```bash
npx vitest run tests/games/flipper/physics.test.ts -t stepBalls
```
Expected: FAIL.

- [ ] **Step 5.3: Implement `stepBalls`**

Append to `src/games/flipper/physics.ts`:

```ts
import {
  GRAVITY, AIR_DRAG, ROLL_FRICTION, V_ROLL,
  SUBSTEPS_BASE, SUBSTEPS_MAX, V_HIGH,
  type Ball, type Vec2,
} from './entities.js';

export interface StaticSegment { a: Vec2; b: Vec2; restitution: number }
export interface CircleCollider { pos: Vec2; radius: number; restitution: number; onHit?: (ball: Ball, normal: Vec2) => void }

export function stepBalls(
  balls: Ball[],
  dt: number,
  segments: StaticSegment[],
  circles: CircleCollider[],
): void {
  for (const ball of balls) {
    if (!ball.alive) continue;

    // Apply gravity + damping
    ball.vel.y += GRAVITY * dt;
    const speed = v2.len(ball.vel);
    if (speed > 0) {
      // Quadratic drag
      const dragFactor = Math.max(0, 1 - AIR_DRAG * speed * dt);
      ball.vel = v2.scale(ball.vel, dragFactor);
      // Rolling friction below threshold
      if (speed < V_ROLL) {
        const dec = ROLL_FRICTION * dt;
        const newSpeed = Math.max(0, speed - dec);
        ball.vel = v2.scale(v2.norm(ball.vel), newSpeed);
      }
    }

    // Adaptive substep count
    const substeps = speed > V_HIGH
      ? Math.min(SUBSTEPS_MAX, SUBSTEPS_BASE + Math.ceil((speed - V_HIGH) / 250))
      : SUBSTEPS_BASE;

    let remaining = dt;
    for (let s = 0; s < substeps && remaining > 0; s++) {
      const sub = remaining / (substeps - s);
      let earliest: { hit: SweptHit; e: number; circle?: CircleCollider } | null = null;
      const disp = v2.scale(ball.vel, sub);

      for (const seg of segments) {
        const h = sweptCircleSegment(ball.pos, disp, ball.radius, seg.a, seg.b);
        if (h && (!earliest || h.toi < earliest.hit.toi)) {
          earliest = { hit: h, e: seg.restitution };
        }
      }
      for (const c of circles) {
        const h = sweptCircleCircle(ball.pos, disp, ball.radius, c.pos, c.radius);
        if (h && (!earliest || h.toi < earliest.hit.toi)) {
          earliest = { hit: h, e: c.restitution, circle: c };
        }
      }

      if (!earliest) {
        ball.pos = v2.add(ball.pos, disp);
        remaining -= sub;
        continue;
      }

      // Advance to TOI, then reflect velocity, then continue with leftover time
      const advance = v2.scale(disp, earliest.hit.toi);
      ball.pos = v2.add(ball.pos, advance);
      // Push out by a tiny epsilon to avoid sticking
      ball.pos = v2.add(ball.pos, v2.scale(earliest.hit.normal, 0.01));
      ball.vel = reflect(ball.vel, earliest.hit.normal, earliest.e);
      if (earliest.circle?.onHit) earliest.circle.onHit(ball, earliest.hit.normal);
      remaining = remaining * (1 - earliest.hit.toi);
    }
  }
}
```

- [ ] **Step 5.4: Run — pass**

```bash
npx vitest run tests/games/flipper/physics.test.ts
```
Expected: all 9 tests pass.

- [ ] **Step 5.5: Commit**

```bash
git add src/games/flipper/physics.ts tests/games/flipper/physics.test.ts
git commit -m "feat(flipper): ball integration with adaptive substepping"
```

---

### Task 6: Flipper kinematics + ball-flipper interaction (TDD)

A flipper is a line segment that pivots around one end. Holding the button drives the angle toward `activeAngleRad`; releasing drives it back to `restAngleRad`. Both are clamped by `FLIPPER_OMEGA`. The flipper-vs-ball collision uses the analytical swept-segment test against the *current* segment (we treat the flipper as static within a substep but use its angular velocity to compute surface velocity at the contact point).

**Files:**
- Create: `src/games/flipper/flippers.ts`
- Test: `tests/games/flipper/flippers.test.ts`

- [ ] **Step 6.1: Failing test**

Create `tests/games/flipper/flippers.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { tickFlipper, flipperSegment, applyFlipperContact } from '../../../src/games/flipper/flippers.js';
import { buildFlippers } from '../../../src/games/flipper/table.js';
import type { Ball } from '../../../src/games/flipper/entities.js';
import { FLIPPER_OMEGA } from '../../../src/games/flipper/entities.js';

describe('tickFlipper', () => {
  it('moves toward active angle when held and clamps angular velocity', () => {
    const f = buildFlippers().left;
    f.held = true;
    const before = f.angleRad;
    tickFlipper(f, 1 / 60);
    expect(Math.abs(f.angVel)).toBeLessThanOrEqual(FLIPPER_OMEGA + 1e-6);
    expect(f.angleRad).not.toBe(before);
  });

  it('returns to rest when released', () => {
    const f = buildFlippers().left;
    f.angleRad = f.activeAngleRad;
    f.held = false;
    for (let i = 0; i < 30; i++) tickFlipper(f, 1 / 60);
    expect(Math.abs(f.angleRad - f.restAngleRad)).toBeLessThan(0.05);
  });
});

describe('flipperSegment', () => {
  it('endpoints are pivot and pivot+L*(cos,sin)', () => {
    const f = buildFlippers().left;
    const seg = flipperSegment(f);
    expect(seg.a).toEqual(f.pivot);
    expect(seg.b.x).toBeCloseTo(f.pivot.x + 50 * Math.cos(f.angleRad));
    expect(seg.b.y).toBeCloseTo(f.pivot.y + 50 * Math.sin(f.angleRad));
  });
});

describe('applyFlipperContact', () => {
  it('imparts upward (negative-y) velocity when a held flipper rises into a ball', () => {
    const f = buildFlippers().left;
    f.held = true;
    f.angVel = -FLIPPER_OMEGA; // rising (angle decreasing toward active)
    const ball: Ball = { pos: { x: f.pivot.x + 30, y: f.pivot.y - 10 }, vel: { x: 0, y: 0 }, radius: 7, alive: true };
    const normal = { x: 0, y: -1 };
    const contact = { x: f.pivot.x + 30, y: f.pivot.y - 7 };
    applyFlipperContact(ball, f, contact, normal);
    expect(ball.vel.y).toBeLessThan(0);
  });
});
```

- [ ] **Step 6.2: Run — fail**

```bash
npx vitest run tests/games/flipper/flippers.test.ts
```
Expected: FAIL — module missing.

- [ ] **Step 6.3: Implement `flippers.ts`**

Create `src/games/flipper/flippers.ts`:

```ts
import {
  FLIPPER_LEN, FLIPPER_OMEGA,
  FLIPPER_RESTITUTION, FLIPPER_FRICTION,
  type Flipper, type Ball, type Vec2,
} from './entities.js';
import { v2, reflect, sweptCircleSegment } from './physics.js';

export function tickFlipper(f: Flipper, dt: number): void {
  const target = f.held ? f.activeAngleRad : f.restAngleRad;
  const delta = target - f.angleRad;
  // Drive at FLIPPER_OMEGA toward target, deceleration when close
  const desiredVel = Math.sign(delta) * Math.min(FLIPPER_OMEGA, Math.abs(delta) / dt);
  f.angVel = clamp(desiredVel, -FLIPPER_OMEGA, FLIPPER_OMEGA);
  f.angleRad += f.angVel * dt;
  // Clamp to range so we never overshoot
  const lo = Math.min(f.restAngleRad, f.activeAngleRad);
  const hi = Math.max(f.restAngleRad, f.activeAngleRad);
  if (f.angleRad < lo) { f.angleRad = lo; f.angVel = 0; }
  if (f.angleRad > hi) { f.angleRad = hi; f.angVel = 0; }
}

export function flipperSegment(f: Flipper): { a: Vec2; b: Vec2 } {
  return {
    a: f.pivot,
    b: {
      x: f.pivot.x + FLIPPER_LEN * Math.cos(f.angleRad),
      y: f.pivot.y + FLIPPER_LEN * Math.sin(f.angleRad),
    },
  };
}

// Surface velocity of a flipper point: ω × r (2D scalar ω, r is offset from pivot)
function surfaceVel(f: Flipper, point: Vec2): Vec2 {
  const r = v2.sub(point, f.pivot);
  // 2D rotation: v = ω × r => (-ω*r.y, ω*r.x)
  return { x: -f.angVel * r.y, y: f.angVel * r.x };
}

// Live-flipper transfer: ball velocity is computed in the surface frame, reflected,
// and the surface velocity is added back.
export function applyFlipperContact(ball: Ball, f: Flipper, contact: Vec2, normal: Vec2): void {
  const vSurf = surfaceVel(f, contact);
  const relVel = v2.sub(ball.vel, vSurf);
  const reflectedRel = reflect(relVel, normal, FLIPPER_RESTITUTION);
  // Tangential blend toward surface motion
  const t = { x: -normal.y, y: normal.x };
  const tComp = v2.dot(reflectedRel, t);
  const surfTangent = v2.dot(vSurf, t);
  const blended = tComp + (surfTangent - tComp) * FLIPPER_FRICTION;
  const finalRel = v2.add(v2.scale(normal, v2.dot(reflectedRel, normal)), v2.scale(t, blended));
  ball.vel = v2.add(finalRel, vSurf);
}

// Sweep a ball against a flipper's current line segment.
export function sweepBallVsFlipper(
  ball: Ball, disp: Vec2, f: Flipper,
): { toi: number; point: Vec2; normal: Vec2 } | null {
  const seg = flipperSegment(f);
  return sweptCircleSegment(ball.pos, disp, ball.radius, seg.a, seg.b);
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}
```

- [ ] **Step 6.4: Run — pass**

```bash
npx vitest run tests/games/flipper/flippers.test.ts
```
Expected: 4 tests pass.

- [ ] **Step 6.5: Commit**

```bash
git add src/games/flipper/flippers.ts tests/games/flipper/flippers.test.ts
git commit -m "feat(flipper): flipper kinematics and ball-vs-flipper transfer"
```

---

### Task 7: Bumpers, slingshots, drop targets (TDD)

Per-fixture interaction inside the integrator. Pop bumpers and slingshots add a kicker impulse on contact (capped by speed). Drop targets are line segments that disappear when hit.

**Important — file split.** The integrator must orchestrate both physics primitives *and* flipper helpers. To keep the module graph acyclic (`physics` ← `flippers`, `physics + flippers` ← `simulation`), the integrator lives in a new `src/games/flipper/simulation.ts` — **not** in `physics.ts`. `physics.ts` stays as pure primitives.

**Files:**
- Create: `src/games/flipper/simulation.ts` — the integrator + `FixtureEvent` type
- Modify: `tests/games/flipper/physics.test.ts` (tests now import from `simulation.js`)

- [ ] **Step 7.1: Failing test**

Append to `physics.test.ts`:

```ts
import { stepBallsWithFixtures } from '../../../src/games/flipper/simulation.js';
import { buildFixtures, buildFlippers } from '../../../src/games/flipper/table.js';
import { POP_KICK_MAX } from '../../../src/games/flipper/entities.js';

describe('stepBallsWithFixtures', () => {
  it('a slow ball touching a pop bumper gets a kick close to POP_KICK_MAX', () => {
    const fixtures = buildFixtures();
    const flippers = buildFlippers();
    const bumper = fixtures.popBumpers[0];
    const balls: Ball[] = [{
      pos: { x: bumper.pos.x - bumper.radius - 8, y: bumper.pos.y },
      vel: { x: 50, y: 0 },
      radius: 7, alive: true,
    }];
    const events: any[] = [];
    stepBallsWithFixtures(balls, 1 / 60, fixtures, flippers, events);
    expect(events.find(e => e.type === 'bumper-hit')).toBeTruthy();
    // Speed should now exceed the input + a noticeable fraction of the kick
    const speed = Math.hypot(balls[0].vel.x, balls[0].vel.y);
    expect(speed).toBeGreaterThan(POP_KICK_MAX * 0.5);
  });

  it('drop target gets knocked down and emits an event', () => {
    const fixtures = buildFixtures();
    const flippers = buildFlippers();
    const t = fixtures.dropTargets[1];
    const midX = (t.a.x + t.b.x) / 2;
    const balls: Ball[] = [{ pos: { x: midX, y: t.a.y - 10 }, vel: { x: 0, y: 600 }, radius: 7, alive: true }];
    const events: any[] = [];
    stepBallsWithFixtures(balls, 1 / 60, fixtures, flippers, events);
    expect(t.down).toBe(true);
    expect(events.find(e => e.type === 'drop-target-hit' && e.id === t.id)).toBeTruthy();
  });
});
```

- [ ] **Step 7.2: Run — fail**

```bash
npx vitest run tests/games/flipper/physics.test.ts -t stepBallsWithFixtures
```
Expected: FAIL.

- [ ] **Step 7.3: Implement `stepBallsWithFixtures` in a new `simulation.ts`**

Create `src/games/flipper/simulation.ts`:

```ts
import {
  GRAVITY, AIR_DRAG, ROLL_FRICTION, V_ROLL,
  SUBSTEPS_BASE, SUBSTEPS_MAX, V_HIGH,
  POP_RESTITUTION, POP_KICK_MAX, POP_KICK_VREF, SLING_KICK_MAX,
  type Vec2, type Fixtures, type Flipper, type Ball,
} from './entities.js';
import {
  v2, reflect, sweptCircleSegment, sweptCircleCircle, type SweptHit,
} from './physics.js';
import { sweepBallVsFlipper, applyFlipperContact } from './flippers.js';

export type FixtureEvent =
  | { type: 'bumper-hit'; id: number; point: Vec2 }
  | { type: 'slingshot-hit'; id: number; point: Vec2 }
  | { type: 'drop-target-hit'; id: number; point: Vec2 }
  | { type: 'wall-hit'; point: Vec2 }
  | { type: 'flipper-hit'; side: 'left' | 'right'; point: Vec2 };

export function stepBallsWithFixtures(
  balls: Ball[],
  dt: number,
  fixtures: Fixtures,
  flippers: { left: Flipper; right: Flipper },
  events: FixtureEvent[],
): void {
  for (const ball of balls) {
    if (!ball.alive) continue;
    integrateOneBall(ball, dt, fixtures, flippers, events);
  }
}

function integrateOneBall(
  ball: Ball, dt: number, fixtures: Fixtures,
  flippers: { left: Flipper; right: Flipper },
  events: FixtureEvent[],
): void {
  // Apply gravity + drag/friction
  ball.vel.y += GRAVITY * dt;
  const speed0 = v2.len(ball.vel);
  if (speed0 > 0) {
    ball.vel = v2.scale(ball.vel, Math.max(0, 1 - AIR_DRAG * speed0 * dt));
    if (speed0 < V_ROLL) {
      const dec = ROLL_FRICTION * dt;
      const ns = Math.max(0, speed0 - dec);
      ball.vel = v2.scale(v2.norm(ball.vel), ns);
    }
  }

  const speed = v2.len(ball.vel);
  const substeps = speed > V_HIGH
    ? Math.min(SUBSTEPS_MAX, SUBSTEPS_BASE + Math.ceil((speed - V_HIGH) / 250))
    : SUBSTEPS_BASE;

  let remaining = dt;
  for (let s = 0; s < substeps && remaining > 0; s++) {
    const sub = remaining / (substeps - s);
    const disp = v2.scale(ball.vel, sub);

    let earliest:
      | { kind: 'wall'; hit: SweptHit; e: number }
      | { kind: 'bumper'; hit: SweptHit; id: number }
      | { kind: 'sling'; hit: SweptHit; id: number; segNormal: Vec2 }
      | { kind: 'drop'; hit: SweptHit; id: number }
      | { kind: 'flipper'; hit: SweptHit; side: 'left' | 'right' }
      | null = null;

    const updateEarliest = (cand: typeof earliest) => {
      if (cand && (!earliest || cand.hit.toi < earliest.hit.toi)) earliest = cand;
    };

    // Static walls
    for (const seg of fixtures.staticSegments) {
      const h = sweptCircleSegment(ball.pos, disp, ball.radius, seg.a, seg.b);
      if (h) updateEarliest({ kind: 'wall', hit: h, e: seg.restitution });
    }
    // Pop bumpers (circles)
    for (const b of fixtures.popBumpers) {
      const h = sweptCircleCircle(ball.pos, disp, ball.radius, b.pos, b.radius);
      if (h) updateEarliest({ kind: 'bumper', hit: h, id: b.id });
    }
    // Slingshots (line segments with kicker)
    for (const sl of fixtures.slingshots) {
      const h = sweptCircleSegment(ball.pos, disp, ball.radius, sl.a, sl.b);
      if (h) updateEarliest({ kind: 'sling', hit: h, id: sl.id, segNormal: v2.norm(sl.normal) });
    }
    // Drop targets (line segments while not down)
    for (const t of fixtures.dropTargets) {
      if (t.down) continue;
      const h = sweptCircleSegment(ball.pos, disp, ball.radius, t.a, t.b);
      if (h) updateEarliest({ kind: 'drop', hit: h, id: t.id });
    }
    // Flippers
    {
      const hL = sweepBallVsFlipper(ball, disp, flippers.left);
      if (hL) updateEarliest({ kind: 'flipper', hit: hL, side: 'left' });
      const hR = sweepBallVsFlipper(ball, disp, flippers.right);
      if (hR) updateEarliest({ kind: 'flipper', hit: hR, side: 'right' });
    }

    if (!earliest) {
      ball.pos = v2.add(ball.pos, disp);
      remaining -= sub;
      continue;
    }

    const advance = v2.scale(disp, earliest.hit.toi);
    ball.pos = v2.add(ball.pos, advance);
    ball.pos = v2.add(ball.pos, v2.scale(earliest.hit.normal, 0.01));

    switch (earliest.kind) {
      case 'wall':
        ball.vel = reflect(ball.vel, earliest.hit.normal, earliest.e);
        events.push({ type: 'wall-hit', point: earliest.hit.point });
        break;
      case 'bumper': {
        ball.vel = reflect(ball.vel, earliest.hit.normal, POP_RESTITUTION);
        const speedNow = v2.len(ball.vel);
        const kickFactor = Math.max(0, 1 - speedNow / POP_KICK_VREF);
        const kick = v2.scale(earliest.hit.normal, POP_KICK_MAX * kickFactor);
        ball.vel = v2.add(ball.vel, kick);
        events.push({ type: 'bumper-hit', id: earliest.id, point: earliest.hit.point });
        break;
      }
      case 'sling': {
        ball.vel = reflect(ball.vel, earliest.hit.normal, POP_RESTITUTION);
        // Push outward along the slingshot's stored face normal (clamped upfield)
        const n = earliest.segNormal;
        const upfield: Vec2 = { x: n.x, y: -Math.abs(n.y) };  // never push downward
        const speedNow = v2.len(ball.vel);
        const kickFactor = Math.max(0, 1 - speedNow / POP_KICK_VREF);
        ball.vel = v2.add(ball.vel, v2.scale(upfield, SLING_KICK_MAX * kickFactor));
        events.push({ type: 'slingshot-hit', id: earliest.id, point: earliest.hit.point });
        break;
      }
      case 'drop': {
        const target = fixtures.dropTargets.find(d => d.id === earliest!['id'])!;
        target.down = true;
        ball.vel = reflect(ball.vel, earliest.hit.normal, 0.3);
        events.push({ type: 'drop-target-hit', id: target.id, point: earliest.hit.point });
        break;
      }
      case 'flipper': {
        const f = earliest.side === 'left' ? flippers.left : flippers.right;
        applyFlipperContact(ball, f, earliest.hit.point, earliest.hit.normal);
        events.push({ type: 'flipper-hit', side: earliest.side, point: earliest.hit.point });
        break;
      }
    }
    remaining = remaining * (1 - earliest.hit.toi);
  }
}
```

- [ ] **Step 7.4: Run — pass**

```bash
npx vitest run tests/games/flipper/physics.test.ts
```
Expected: all tests pass.

- [ ] **Step 7.5: Commit**

```bash
git add src/games/flipper/physics.ts tests/games/flipper/physics.test.ts
git commit -m "feat(flipper): bumpers, slingshots, and drop-target collisions"
```

---

### Task 8: Cradle clamp + ball-ball collisions (TDD)

Two finishing physics touches: when a ball is in sustained low-speed contact with a held flipper, lock its velocity to the flipper's surface velocity to kill jitter; and when two balls (multiball) collide, resolve them with equal-mass elastic.

**Files:**
- Modify: `src/games/flipper/flippers.ts`
- Modify: `src/games/flipper/physics.ts`
- Modify: `tests/games/flipper/flippers.test.ts`

- [ ] **Step 8.1: Failing test for cradle**

Append to `tests/games/flipper/flippers.test.ts`:

```ts
import { cradleClamp } from '../../../src/games/flipper/flippers.js';

describe('cradleClamp', () => {
  it('locks low-speed ball velocity to surface velocity of held flipper', () => {
    const f = buildFlippers().left;
    f.held = true;
    f.angVel = 0.5;
    const ball: Ball = { pos: { x: f.pivot.x + 30, y: f.pivot.y - 5 }, vel: { x: 5, y: 5 }, radius: 7, alive: true };
    cradleClamp(ball, f);
    // For point r=(30, -5), surface vel = (-ω*r.y, ω*r.x) = (2.5, 15)
    expect(ball.vel.x).toBeCloseTo(2.5, 1);
    expect(ball.vel.y).toBeCloseTo(15, 1);
  });

  it('does nothing when ball is fast or flipper not held', () => {
    const f = buildFlippers().left;
    f.held = false;
    const ball: Ball = { pos: { x: f.pivot.x + 30, y: f.pivot.y - 5 }, vel: { x: 200, y: 0 }, radius: 7, alive: true };
    const before = { ...ball.vel };
    cradleClamp(ball, f);
    expect(ball.vel).toEqual(before);
  });
});
```

- [ ] **Step 8.2: Run — fail**

```bash
npx vitest run tests/games/flipper/flippers.test.ts -t cradleClamp
```
Expected: FAIL.

- [ ] **Step 8.3: Implement `cradleClamp`**

Append to `src/games/flipper/flippers.ts`:

```ts
import { V_CRADLE, FLIPPER_LEN } from './entities.js';

export function cradleClamp(ball: Ball, f: Flipper): void {
  if (!f.held) return;
  if (v2.len(ball.vel) > V_CRADLE) return;
  // Project ball onto flipper segment
  const seg = flipperSegment(f);
  const ab = v2.sub(seg.b, seg.a);
  const t = v2.dot(v2.sub(ball.pos, seg.a), ab) / v2.dot(ab, ab);
  if (t < 0 || t > 1) return;
  const nearest = v2.add(seg.a, v2.scale(ab, t));
  const dist = v2.len(v2.sub(ball.pos, nearest));
  if (dist > ball.radius + 1.5) return;          // not actually touching
  // Surface velocity at the contact point
  const r = v2.sub(nearest, f.pivot);
  ball.vel = { x: -f.angVel * r.y, y: f.angVel * r.x };
}
```

- [ ] **Step 8.4: Failing test for ball-ball**

Append to `physics.test.ts`:

```ts
import { resolveBallBall } from '../../../src/games/flipper/physics.js';

describe('resolveBallBall', () => {
  it('exchanges velocity components along the line of centres for equal masses', () => {
    const a: Ball = { pos: { x: 0, y: 0 }, vel: { x: 100, y: 0 }, radius: 7, alive: true };
    const b: Ball = { pos: { x: 13, y: 0 }, vel: { x: 0, y: 0 }, radius: 7, alive: true };
    resolveBallBall(a, b);
    expect(a.vel.x).toBeCloseTo(0);
    expect(b.vel.x).toBeCloseTo(100);
  });
});
```

- [ ] **Step 8.5: Run — fail**

```bash
npx vitest run tests/games/flipper/physics.test.ts -t resolveBallBall
```
Expected: FAIL.

- [ ] **Step 8.6: Implement `resolveBallBall`**

Append to `src/games/flipper/physics.ts`:

```ts
export function resolveBallBall(a: Ball, b: Ball): void {
  const delta = v2.sub(b.pos, a.pos);
  const dist = v2.len(delta);
  const sumR = a.radius + b.radius;
  if (dist >= sumR || dist < 1e-9) return;
  const n = v2.scale(delta, 1 / dist);
  // Push apart so they no longer overlap
  const overlap = sumR - dist;
  a.pos = v2.sub(a.pos, v2.scale(n, overlap / 2));
  b.pos = v2.add(b.pos, v2.scale(n, overlap / 2));
  // Equal-mass elastic: swap velocities along n
  const va = v2.dot(a.vel, n);
  const vb = v2.dot(b.vel, n);
  if (vb - va >= 0) return;       // already separating
  const diff = (vb - va);          // negative
  a.vel = v2.add(a.vel, v2.scale(n, diff));
  b.vel = v2.sub(b.vel, v2.scale(n, diff));
}
```

- [ ] **Step 8.7: Run all physics + flipper tests — pass**

```bash
npx vitest run tests/games/flipper
```
Expected: all pass.

- [ ] **Step 8.8: Commit**

```bash
git add src/games/flipper/flippers.ts src/games/flipper/physics.ts tests/games/flipper
git commit -m "feat(flipper): cradle clamp and ball-ball elastic resolution"
```

---

### Task 9: Plunger, nudge, tilt meter (TDD)

Pure-state helpers for the input-driven actions. All functions take and mutate `GameState` slices.

**Files:**
- Create: `src/games/flipper/rules.ts` (will be expanded in later tasks)
- Test: `tests/games/flipper/rules.test.ts`

- [ ] **Step 9.1: Failing test**

Create `tests/games/flipper/rules.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { applyNudge, tickTilt, plungerCharge, plungerRelease } from '../../../src/games/flipper/rules.js';
import { createInitialState } from '../../../src/games/flipper/entities.js';
import { TILT_TILT } from '../../../src/games/flipper/entities.js';

describe('plunger', () => {
  it('charges over time and clamps at the per-game ceiling', () => {
    const s = createInitialState(0);
    s.plunger.charging = true;
    for (let i = 0; i < 200; i++) plungerCharge(s, 16);
    expect(s.plunger.charge).toBeLessThanOrEqual(s.plunger.ceiling);
    expect(s.plunger.charge).toBeGreaterThan(0);
  });

  it('release with charge < 25% spawns a dribble (low velocity)', () => {
    const s = createInitialState(0);
    s.plunger.charge = 0.1;
    const v = plungerRelease(s);
    expect(v).toBeGreaterThan(0);
    expect(v).toBeLessThan(300);
  });

  it('release at full charge yields PLUNGER_VMAX', () => {
    const s = createInitialState(0);
    s.plunger.charge = 1.0;
    expect(plungerRelease(s)).toBeGreaterThan(900);
  });
});

describe('nudge / tilt', () => {
  it('crosses TILT threshold after enough nudges within the window', () => {
    const s = createInitialState(0);
    for (let i = 0; i < 10; i++) {
      applyNudge(s, 'left', 100);
      tickTilt(s, 50);
    }
    expect(s.nudge.tilted).toBe(true);
  });

  it('window expires old nudges so meter cools down', () => {
    const s = createInitialState(0);
    applyNudge(s, 'left', 100);
    tickTilt(s, 2000);
    // After 2 seconds, nothing in window
    expect(s.nudge.history.length).toBe(0);
  });
});
```

- [ ] **Step 9.2: Run — fail**

```bash
npx vitest run tests/games/flipper/rules.test.ts
```
Expected: FAIL — module missing.

- [ ] **Step 9.3: Implement plunger / nudge / tilt in `rules.ts`**

Create `src/games/flipper/rules.ts`:

```ts
import {
  PLUNGER_CHARGE_MS, PLUNGER_VMAX,
  TILT_WINDOW_MS, TILT_WARN, TILT_TILT,
  type GameState,
} from './entities.js';

// ─── Plunger ────────────────────────────────────────────────────────────────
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
    // Dribble — small fraction of vmax
    return PLUNGER_VMAX * 0.18 * (c / 0.25);
  }
  return PLUNGER_VMAX * c;
}

// ─── Nudge & Tilt ──────────────────────────────────────────────────────────
export function applyNudge(s: GameState, dir: 'left' | 'right' | 'up', magnitude: number): void {
  s.nudge.history.push({ tMs: s.tMs, magnitude });
  // Apply impulse to all balls + visual shake
  const dx = dir === 'left' ? -magnitude * 0.8 : dir === 'right' ? magnitude * 0.8 : 0;
  const dy = dir === 'up' ? -magnitude * 0.6 : 0;
  for (const ball of s.balls) {
    ball.vel.x += dx;
    ball.vel.y += dy;
  }
  s.nudge.shakeOffset = { x: dx > 0 ? 2 : dx < 0 ? -2 : 0, y: dy < 0 ? -2 : 0 };
  // Update tilt meter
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

export function tickTilt(s: GameState, dtMs: number): void {
  s.nudge.history = s.nudge.history.filter(h => s.tMs - h.tMs <= TILT_WINDOW_MS);
  if (s.nudge.shakeOffset.x !== 0 || s.nudge.shakeOffset.y !== 0) {
    s.nudge.shakeOffset = { x: 0, y: 0 };
  }
  // tMs advance is the caller's responsibility; we just use the existing s.tMs
  void dtMs;
}
```

(`tickTilt` reads `s.tMs` which is bumped by the host loop; the test bumps `s.tMs` indirectly by calling `applyNudge` and then inspecting after a long delay — see updated test in 9.5.)

- [ ] **Step 9.4: Adjust the tilt-window test to advance `s.tMs`**

Re-open `tests/games/flipper/rules.test.ts` and replace the two nudge/tilt tests with versions that advance `s.tMs` explicitly:

```ts
describe('nudge / tilt', () => {
  it('crosses TILT threshold after enough nudges within the window', () => {
    const s = createInitialState(0);
    for (let i = 0; i < 10; i++) {
      applyNudge(s, 'left', 100);
      s.tMs += 50;
      tickTilt(s, 50);
    }
    expect(s.nudge.tilted).toBe(true);
  });

  it('window expires old nudges so meter cools down', () => {
    const s = createInitialState(0);
    applyNudge(s, 'left', 100);
    s.tMs += 2000;
    tickTilt(s, 2000);
    expect(s.nudge.history.length).toBe(0);
  });
});
```

- [ ] **Step 9.5: Run — pass**

```bash
npx vitest run tests/games/flipper/rules.test.ts
```
Expected: 5 tests pass.

- [ ] **Step 9.6: Commit**

```bash
git add src/games/flipper/rules.ts tests/games/flipper/rules.test.ts
git commit -m "feat(flipper): plunger charge/release, nudge, tilt meter"
```

---

### Task 10: Rules — fixture events → score, multiplier ramp (TDD)

Wire physics-emitted `FixtureEvent`s through a rules step that updates score, lights, drop-target completions, and the bonus multiplier.

**Files:**
- Modify: `src/games/flipper/rules.ts`
- Modify: `tests/games/flipper/rules.test.ts`

- [ ] **Step 10.1: Failing test**

Append to `tests/games/flipper/rules.test.ts`:

```ts
import { processFixtureEvents } from '../../../src/games/flipper/rules.js';
import type { FixtureEvent } from '../../../src/games/flipper/simulation.js';

describe('processFixtureEvents — scoring & multiplier', () => {
  it('scores 100 for a bumper hit', () => {
    const s = createInitialState(0);
    const ev: FixtureEvent[] = [{ type: 'bumper-hit', id: 0, point: { x: 0, y: 0 } }];
    processFixtureEvents(s, ev);
    expect(s.score).toBe(100);
  });

  it('completes drop bank → +5000, bank reset, multiplier ramp ×1→×2', () => {
    const s = createInitialState(0);
    s.score = 0;
    const ev: FixtureEvent[] = [
      { type: 'drop-target-hit', id: 0, point: { x: 0, y: 0 } },
      { type: 'drop-target-hit', id: 1, point: { x: 0, y: 0 } },
      { type: 'drop-target-hit', id: 2, point: { x: 0, y: 0 } },
    ];
    processFixtureEvents(s, ev);
    expect(s.score).toBe(500 * 3 + 5000);
    expect(s.multiplier).toBe(2);
    // Bank should have reset
    expect(s.fixtures.dropTargets.every(t => !t.down)).toBe(true);
  });

  it('multiplier ramp caps at ×5', () => {
    const s = createInitialState(0);
    for (let bank = 0; bank < 5; bank++) {
      processFixtureEvents(s, [
        { type: 'drop-target-hit', id: 0, point: { x: 0, y: 0 } },
        { type: 'drop-target-hit', id: 1, point: { x: 0, y: 0 } },
        { type: 'drop-target-hit', id: 2, point: { x: 0, y: 0 } },
      ]);
    }
    expect(s.multiplier).toBe(5);
  });
});
```

- [ ] **Step 10.2: Run — fail**

```bash
npx vitest run tests/games/flipper/rules.test.ts -t multiplier
```
Expected: FAIL.

- [ ] **Step 10.3: Implement `processFixtureEvents`**

Append to `src/games/flipper/rules.ts`:

```ts
import type { FixtureEvent } from './simulation.js';

export function processFixtureEvents(s: GameState, events: FixtureEvent[]): void {
  if (s.nudge.tilted) {
    // Ignore scoring while tilted — but still process state-side effects (e.g. wall hits)
    for (const e of events) {
      if (e.type === 'wall-hit') s.sfxQueue.push('flipper');
    }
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
        const allDown = s.fixtures.dropTargets.every(t => t.down);
        if (allDown) {
          s.score += s.multiball.active ? 25000 : 5000;
          s.bonus.bankClears++;
          // Ramp multiplier 1→2→3→5 (cap)
          const next = nextMultiplier(s.multiplier);
          s.multiplier = next;
          for (const t of s.fixtures.dropTargets) t.down = false;
          s.sfxQueue.push(s.multiball.active ? 'jackpot' : 'drop-target');
        }
        break;
      }
      case 'flipper-hit':
        s.sfxQueue.push('flipper');
        break;
      case 'wall-hit':
        // Silent (or use a mild bounce sfx if desired later)
        break;
    }
  }
}

function nextMultiplier(m: 1 | 2 | 3 | 5): 1 | 2 | 3 | 5 {
  if (m === 1) return 2;
  if (m === 2) return 3;
  return 5;  // 3 → 5, 5 → 5
}
```

- [ ] **Step 10.4: Run — pass**

```bash
npx vitest run tests/games/flipper/rules.test.ts
```
Expected: all pass.

- [ ] **Step 10.5: Commit**

```bash
git add src/games/flipper/rules.ts tests/games/flipper/rules.test.ts
git commit -m "feat(flipper): score events, drop-bank completion, multiplier ramp"
```

---

### Task 11: Rules — rollovers, inlanes, orbit, lock saucer, multiball (TDD)

Trigger-based events: ball passes through a thin trigger segment → fire the rule. Detected by checking if the ball's segment-of-motion crosses the trigger segment within this frame (a simple segment-segment intersection — no need for swept circle since these are non-blocking).

**Files:**
- Modify: `src/games/flipper/physics.ts` — emit trigger events from a separate pass
- Modify: `src/games/flipper/rules.ts`
- Modify: `tests/games/flipper/rules.test.ts`

- [ ] **Step 11.1: Failing test (triggers + multiball)**

Append to `tests/games/flipper/rules.test.ts`:

```ts
import { processTriggerEvents } from '../../../src/games/flipper/rules.js';
import type { TriggerEvent } from '../../../src/games/flipper/simulation.js';

describe('processTriggerEvents — lights, locks, multiball', () => {
  it('rollover lit advances BONUS letters and gives points', () => {
    const s = createInitialState(0);
    const ev: TriggerEvent[] = [{ type: 'rollover', laneId: 0 }];
    processTriggerEvents(s, ev);
    expect(s.bonus.letters).toBe(1);
    expect(s.score).toBe(500);
    expect(s.fixtures.rolloverLanes[0].lit).toBe('on');
  });

  it('orbit decrements orbits-to-next-lock and lights LOCK at 0', () => {
    const s = createInitialState(0);
    s.multiball.orbitsToNextLock = 1;
    processTriggerEvents(s, [{ type: 'orbit' }]);
    expect(s.multiball.orbitsToNextLock).toBe(0);
    expect(s.fixtures.saucer.capturing).toBe(true);
  });

  it('saucer-lock with one lock primed adds a lock; second lock starts multiball', () => {
    const s = createInitialState(0);
    s.fixtures.saucer.capturing = true;
    s.balls = [{ pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, radius: 7, alive: true }];
    processTriggerEvents(s, [{ type: 'saucer-lock', ballIndex: 0 }]);
    expect(s.multiball.locks).toBe(1);
    expect(s.multiball.active).toBe(false);
    // Re-arm orbit gating
    expect(s.multiball.orbitsToNextLock).toBe(2);

    s.fixtures.saucer.capturing = true;
    processTriggerEvents(s, [{ type: 'saucer-lock', ballIndex: 0 }]);
    expect(s.multiball.locks).toBe(2);
    expect(s.multiball.active).toBe(true);
    expect(s.balls.length).toBeGreaterThanOrEqual(2);
  });
});
```

- [ ] **Step 11.2: Run — fail**

```bash
npx vitest run tests/games/flipper/rules.test.ts -t processTriggerEvents
```
Expected: FAIL.

- [ ] **Step 11.3: Add `TriggerEvent` and trigger-pass helpers to `simulation.ts`**

Append to `src/games/flipper/simulation.ts`:

```ts
export type TriggerEvent =
  | { type: 'rollover'; laneId: number }
  | { type: 'inlane'; side: 'left' | 'right' }
  | { type: 'orbit' }
  | { type: 'saucer-lock'; ballIndex: number }
  | { type: 'spinner-tick' };

// Segment-segment intersection on the *previous-position → current-position* path.
// Used to detect non-blocking trigger crossings.
export function segmentsIntersect(p1: Vec2, p2: Vec2, q1: Vec2, q2: Vec2): boolean {
  const d1 = v2.cross(v2.sub(p2, p1), v2.sub(q1, p1));
  const d2 = v2.cross(v2.sub(p2, p1), v2.sub(q2, p1));
  const d3 = v2.cross(v2.sub(q2, q1), v2.sub(p1, q1));
  const d4 = v2.cross(v2.sub(q2, q1), v2.sub(p2, q1));
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0))
      && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

export function detectTriggers(
  prevPositions: Vec2[],
  fixtures: Fixtures,
  balls: Ball[],
): TriggerEvent[] {
  const out: TriggerEvent[] = [];
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    if (!b.alive) continue;
    const p1 = prevPositions[i];
    const p2 = b.pos;
    for (const lane of fixtures.rolloverLanes) {
      if (segmentsIntersect(p1, p2, lane.trigger.a, lane.trigger.b)) {
        out.push({ type: 'rollover', laneId: lane.id });
      }
    }
    for (const il of fixtures.inlanes) {
      if (segmentsIntersect(p1, p2, il.trigger.a, il.trigger.b)) {
        out.push({ type: 'inlane', side: il.side });
      }
    }
    if (segmentsIntersect(p1, p2, fixtures.orbit.trigger.a, fixtures.orbit.trigger.b)) {
      out.push({ type: 'orbit' });
    }
    // Saucer pull-in: ball within radius and saucer is currently capturing-eligible
    if (fixtures.saucer.capturing) {
      const dx = b.pos.x - fixtures.saucer.pos.x;
      const dy = b.pos.y - fixtures.saucer.pos.y;
      if (dx * dx + dy * dy <= (fixtures.saucer.radius + b.radius) ** 2) {
        out.push({ type: 'saucer-lock', ballIndex: i });
      }
    }
    // Spinner tick: ball passes through a small box around the spinner pivot
    const sp = fixtures.spinner;
    const spBoxA: Vec2 = { x: sp.pivot.x, y: sp.pivot.y - sp.halfLen };
    const spBoxB: Vec2 = { x: sp.pivot.x, y: sp.pivot.y + sp.halfLen };
    if (segmentsIntersect(p1, p2, spBoxA, spBoxB)) {
      out.push({ type: 'spinner-tick' });
    }
  }
  return out;
}
```

- [ ] **Step 11.4: Implement `processTriggerEvents`**

Append to `src/games/flipper/rules.ts`:

```ts
import type { TriggerEvent } from './physics.js';
import { BALL_R, PF_W } from './entities.js';

export function processTriggerEvents(s: GameState, events: TriggerEvent[]): void {
  if (s.nudge.tilted) return;
  for (const ev of events) {
    switch (ev.type) {
      case 'rollover': {
        const lane = s.fixtures.rolloverLanes.find(l => l.id === ev.laneId);
        if (!lane) break;
        if (lane.lit !== 'on') {
          lane.lit = 'on';
          s.bonus.letters = Math.min(5, s.bonus.letters + 1);
        }
        s.score += 500;
        break;
      }
      case 'inlane':
        s.score += 1000;
        // Light next bonus letter (one of the unlit lanes)
        for (const lane of s.fixtures.rolloverLanes) {
          if (lane.lit === 'off') {
            lane.lit = 'on';
            s.bonus.letters = Math.min(5, s.bonus.letters + 1);
            break;
          }
        }
        break;
      case 'orbit':
        s.score += 2000;
        s.multiball.orbitsToNextLock = Math.max(0, s.multiball.orbitsToNextLock - 1);
        if (s.multiball.orbitsToNextLock === 0) {
          s.fixtures.saucer.capturing = true;
        }
        break;
      case 'saucer-lock': {
        s.score += 1000;
        s.sfxQueue.push('lock-saucer');
        const ball = s.balls[ev.ballIndex];
        if (!ball) break;
        s.fixtures.saucer.capturing = false;
        s.fixtures.saucer.captureUntilMs = s.tMs + 1000;
        // Park the ball in the saucer
        ball.pos = { ...s.fixtures.saucer.pos };
        ball.vel = { x: 0, y: 0 };
        s.multiball.locks++;
        if (s.multiball.locks >= 2) {
          // Multiball start
          s.multiball.active = true;
          s.multiball.jackpotLit = true;
          s.sfxQueue.push('multiball-start');
          // Spawn additional balls onto the playfield
          for (let i = 0; i < 2; i++) {
            s.balls.push({
              pos: { x: PF_W * 0.5 + (i === 0 ? -20 : 20), y: 100 },
              vel: { x: i === 0 ? -120 : 120, y: 100 },
              radius: BALL_R, alive: true,
            });
          }
          // Reset locks for any future re-qualification (not required in v1)
          s.multiball.locks = 0;
        } else {
          // Eject in 1s — handled by `tickSaucer`
          s.multiball.orbitsToNextLock = 2;
        }
        break;
      }
      case 'spinner-tick':
        s.score += 100;
        break;
    }
  }
}

export function tickSaucer(s: GameState, _dtMs: number): void {
  const sa = s.fixtures.saucer;
  if (sa.captureUntilMs > 0 && s.tMs >= sa.captureUntilMs) {
    sa.captureUntilMs = 0;
    // If we are not in multiball mode, eject the ball that's parked here
    const parked = s.balls.find(b => b.alive && Math.hypot(b.pos.x - sa.pos.x, b.pos.y - sa.pos.y) < sa.radius + 1);
    if (parked && !s.multiball.active) {
      parked.vel = { x: -300, y: 200 };  // ejection vector
    }
  }
}
```

- [ ] **Step 11.5: Run — pass**

```bash
npx vitest run tests/games/flipper/rules.test.ts
```
Expected: all pass.

- [ ] **Step 11.6: Commit**

```bash
git add src/games/flipper/physics.ts src/games/flipper/rules.ts tests/games/flipper/rules.test.ts
git commit -m "feat(flipper): triggers, rollovers, inlanes, orbit, lock saucer, multiball start"
```

---

### Task 12: Rules — end-of-ball bonus countdown + skill shot (TDD)

When the last active ball drains, transition to a `bonusCount` phase that awards `(letters + bankClears) * multiplier * BONUS_BASE` over ~2 seconds, emitting `bonus-count` SFX per tick.

**Files:**
- Modify: `src/games/flipper/rules.ts`
- Modify: `tests/games/flipper/rules.test.ts`

- [ ] **Step 12.1: Failing test**

Append to `tests/games/flipper/rules.test.ts`:

```ts
import { startBonusCount, tickBonusCount, awardSkillShot } from '../../../src/games/flipper/rules.js';

describe('end-of-ball bonus', () => {
  it('startBonusCount sets remaining = (letters + bankClears) × multiplier × 1000', () => {
    const s = createInitialState(0);
    s.bonus.letters = 3;
    s.bonus.bankClears = 2;
    s.multiplier = 2;
    startBonusCount(s);
    expect(s.bonus.countingDown).toBe(true);
    expect(s.bonus.remaining).toBe((3 + 2) * 2 * 1000);
  });

  it('tickBonusCount drains remaining into score and stops at 0', () => {
    const s = createInitialState(0);
    s.bonus.letters = 1;
    s.bonus.bankClears = 1;
    s.multiplier = 1;
    startBonusCount(s);
    while (s.bonus.countingDown) tickBonusCount(s, 100);
    expect(s.score).toBe(2000);
    expect(s.bonus.remaining).toBe(0);
  });
});

describe('skill shot', () => {
  it('awards 5000 only on first ball', () => {
    const s = createInitialState(0);
    s.ball = 1;
    awardSkillShot(s);
    expect(s.score).toBe(5000);
    s.score = 0;
    s.ball = 2;
    awardSkillShot(s);
    expect(s.score).toBe(0);
  });
});
```

- [ ] **Step 12.2: Run — fail**

```bash
npx vitest run tests/games/flipper/rules.test.ts -t bonus
```
Expected: FAIL.

- [ ] **Step 12.3: Implement bonus + skill shot**

Append to `src/games/flipper/rules.ts`:

```ts
import { BONUS_BASE } from './entities.js';

export function startBonusCount(s: GameState): void {
  const total = (s.bonus.letters + s.bonus.bankClears) * s.multiplier * BONUS_BASE;
  s.bonus.remaining = total;
  s.bonus.countingDown = total > 0;
  s.phase = { kind: 'bonusCount', remainingMs: 2000 };
}

export function tickBonusCount(s: GameState, dtMs: number): void {
  if (!s.bonus.countingDown) return;
  // Drain at fixed rate so total empties in ~2s regardless of size
  const totalAtStart =
    (s.bonus.letters + s.bonus.bankClears) * s.multiplier * BONUS_BASE;
  const drainPerMs = totalAtStart / 2000;
  const tickPts = Math.min(s.bonus.remaining, Math.max(BONUS_BASE / 2, drainPerMs * dtMs));
  s.bonus.remaining -= tickPts;
  s.score += Math.round(tickPts);
  s.sfxQueue.push('bonus-count');
  if (s.bonus.remaining <= 0) {
    s.bonus.remaining = 0;
    s.bonus.countingDown = false;
  }
}

export function awardSkillShot(s: GameState): void {
  if (s.ball !== 1) return;
  s.score += 5000;
  s.sfxQueue.push('jackpot');
}
```

- [ ] **Step 12.4: Run — pass**

```bash
npx vitest run tests/games/flipper/rules.test.ts
```
Expected: all pass.

- [ ] **Step 12.5: Commit**

```bash
git add src/games/flipper/rules.ts tests/games/flipper/rules.test.ts
git commit -m "feat(flipper): end-of-ball bonus countdown and skill-shot award"
```

---

### Task 13: Renderer (DMD, bezels, playfield, fixtures, balls)

Pure render — reads state, writes pixels. No state mutation.

**Files:**
- Create: `src/games/flipper/render.ts`
- Modify: `src/games/flipper/index.ts` to call `renderScene`

- [ ] **Step 13.1: Implement `render.ts`**

Create `src/games/flipper/render.ts`:

```ts
import {
  CANVAS_W, CANVAS_H, PF_X, PF_Y, PF_W, PF_H, DMD_H,
  FLIPPER_LEN, FLIPPER_THICKNESS,
  type GameState, type Flipper,
} from './entities.js';

const COL_BG = '#0A0014';
const COL_PF = '#1A0030';
const COL_NEON_PINK = '#FF2A6D';
const COL_NEON_CYAN = '#05D9E8';
const COL_NEON_YELLOW = '#FFE66D';
const COL_DMD_BG = '#070016';
const COL_DMD_FG = '#FF8C42';
const COL_BEZEL = '#150028';

export function renderScene(ctx: CanvasRenderingContext2D, state: GameState): void {
  // Background
  ctx.fillStyle = COL_BG;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // DMD strip
  drawDmd(ctx, state);

  // Bezels
  ctx.fillStyle = COL_BEZEL;
  ctx.fillRect(0, DMD_H, PF_X, PF_H);
  ctx.fillRect(PF_X + PF_W, DMD_H, CANVAS_W - (PF_X + PF_W), PF_H);

  // Indicator lights on the bezels (BONUS letters + drop-target progress)
  drawBezelIndicators(ctx, state);

  // Playfield (with optional shake offset)
  ctx.save();
  ctx.translate(PF_X + state.nudge.shakeOffset.x, PF_Y + state.nudge.shakeOffset.y);
  ctx.fillStyle = COL_PF;
  ctx.fillRect(0, 0, PF_W, PF_H);
  drawTable(ctx, state);
  drawFixtures(ctx, state);
  drawFlippers(ctx, state);
  drawBalls(ctx, state);
  ctx.restore();
}

function drawDmd(ctx: CanvasRenderingContext2D, s: GameState): void {
  ctx.fillStyle = COL_DMD_BG;
  ctx.fillRect(0, 0, CANVAS_W, DMD_H);
  ctx.fillStyle = COL_DMD_FG;
  ctx.font = '24px "Press Start 2P", monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(String(s.score).padStart(7, '0'), 16, DMD_H / 2);
  ctx.textAlign = 'right';
  ctx.fillText(`BALL ${s.ball}  X${s.multiplier}`, CANVAS_W - 16, DMD_H / 2);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'start';
  if (s.nudge.tilted) {
    ctx.fillStyle = '#FF2A6D';
    ctx.textAlign = 'center';
    ctx.fillText('TILT', CANVAS_W / 2, DMD_H / 2 + 8);
    ctx.textAlign = 'start';
  } else if (s.tMs < s.nudge.warnUntilMs) {
    ctx.fillStyle = '#FFE66D';
    ctx.textAlign = 'center';
    ctx.fillText('DANGER', CANVAS_W / 2, DMD_H / 2 + 8);
    ctx.textAlign = 'start';
  }
}

function drawBezelIndicators(ctx: CanvasRenderingContext2D, s: GameState): void {
  // Left bezel: BONUS letters (vertical column)
  const letters = ['B', 'O', 'N', 'U', 'S'];
  ctx.font = '16px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 5; i++) {
    const lit = i < s.bonus.letters;
    ctx.fillStyle = lit ? COL_NEON_YELLOW : '#3A2050';
    ctx.fillText(letters[i], PF_X / 2, DMD_H + 30 + i * 26);
  }
  // Right bezel: drop-target progress
  ctx.font = '12px "Press Start 2P", monospace';
  for (let i = 0; i < 3; i++) {
    const t = s.fixtures.dropTargets[i];
    ctx.fillStyle = t.down ? '#3A2050' : COL_NEON_CYAN;
    ctx.fillRect(PF_X + PF_W + 18 + i * 30, DMD_H + 30, 22, 22);
  }
  // Tilt meter bar
  const meterY = DMD_H + 250;
  ctx.strokeStyle = '#3A2050';
  ctx.strokeRect(PF_X + PF_W + 16, meterY, 90, 12);
  const total = s.nudge.history
    .filter(h => s.tMs - h.tMs <= 800)
    .reduce((sum, h) => sum + h.magnitude, 0);
  const pct = Math.min(1, total / 600);
  ctx.fillStyle = pct > 0.66 ? '#FF2A6D' : pct > 0.33 ? COL_NEON_YELLOW : COL_NEON_CYAN;
  ctx.fillRect(PF_X + PF_W + 16, meterY, 90 * pct, 12);
  ctx.fillStyle = '#666';
  ctx.font = '8px "Press Start 2P", monospace';
  ctx.fillText('TILT', PF_X + PF_W + 16 + 45, meterY + 24);
  // Plunger gauge
  const pgX = PF_X + PF_W + 16;
  const pgY = DMD_H + PF_H - 90;
  ctx.strokeStyle = '#3A2050';
  ctx.strokeRect(pgX, pgY, 18, 70);
  ctx.fillStyle = COL_NEON_PINK;
  const fillH = 70 * s.plunger.charge;
  ctx.fillRect(pgX, pgY + 70 - fillH, 18, fillH);
  ctx.textAlign = 'start';
  ctx.textBaseline = 'alphabetic';
}

function drawTable(ctx: CanvasRenderingContext2D, s: GameState): void {
  ctx.strokeStyle = COL_NEON_CYAN;
  ctx.lineWidth = 2;
  for (const seg of s.fixtures.staticSegments) {
    ctx.beginPath();
    ctx.moveTo(seg.a.x, seg.a.y);
    ctx.lineTo(seg.b.x, seg.b.y);
    ctx.stroke();
  }
}

function drawFixtures(ctx: CanvasRenderingContext2D, s: GameState): void {
  // Pop bumpers
  for (const b of s.fixtures.popBumpers) {
    const flashing = s.tMs < b.flashUntilMs;
    ctx.fillStyle = flashing ? COL_NEON_YELLOW : COL_NEON_PINK;
    ctx.beginPath();
    ctx.arc(b.pos.x, b.pos.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // Slingshots
  ctx.strokeStyle = COL_NEON_YELLOW;
  ctx.lineWidth = 4;
  for (const sl of s.fixtures.slingshots) {
    ctx.beginPath();
    ctx.moveTo(sl.a.x, sl.a.y);
    ctx.lineTo(sl.b.x, sl.b.y);
    ctx.stroke();
  }
  // Drop targets
  for (const t of s.fixtures.dropTargets) {
    if (t.down) continue;
    ctx.fillStyle = COL_NEON_CYAN;
    const w = t.b.x - t.a.x;
    ctx.fillRect(t.a.x, t.a.y - 6, w, 6);
  }
  // Spinner
  const sp = s.fixtures.spinner;
  ctx.save();
  ctx.translate(sp.pivot.x, sp.pivot.y);
  ctx.rotate(sp.angleRad);
  ctx.strokeStyle = COL_NEON_YELLOW;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-sp.halfLen, 0);
  ctx.lineTo(sp.halfLen, 0);
  ctx.stroke();
  ctx.restore();
  // Saucer
  const sa = s.fixtures.saucer;
  ctx.fillStyle = sa.capturing ? COL_NEON_PINK : '#3A2050';
  ctx.beginPath();
  ctx.arc(sa.pos.x, sa.pos.y, sa.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();
  // Rollover lanes
  for (const lane of s.fixtures.rolloverLanes) {
    ctx.fillStyle = lane.lit === 'on' ? COL_NEON_YELLOW : '#3A2050';
    ctx.fillRect(lane.trigger.a.x, lane.trigger.a.y - 4, lane.trigger.b.x - lane.trigger.a.x, 4);
  }
}

function drawFlippers(ctx: CanvasRenderingContext2D, s: GameState): void {
  drawFlipper(ctx, s.flippers.left);
  drawFlipper(ctx, s.flippers.right);
}

function drawFlipper(ctx: CanvasRenderingContext2D, f: Flipper): void {
  const tipX = f.pivot.x + FLIPPER_LEN * Math.cos(f.angleRad);
  const tipY = f.pivot.y + FLIPPER_LEN * Math.sin(f.angleRad);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = FLIPPER_THICKNESS;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(f.pivot.x, f.pivot.y);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

function drawBalls(ctx: CanvasRenderingContext2D, s: GameState): void {
  for (const b of s.balls) {
    if (!b.alive) continue;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(b.pos.x, b.pos.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#888';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}
```

- [ ] **Step 13.2: Wire renderer into `index.ts`**

Replace the `render` method body in `src/games/flipper/index.ts`:

```ts
import { renderScene } from './render.js';
// …
render(ctx: CanvasRenderingContext2D): void {
  renderScene(ctx, this.state);
  if (this.paused) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#FFE66D';
    ctx.font = '14px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', CANVAS_W / 2, CANVAS_H / 2);
    ctx.textAlign = 'start';
  }
}
```

- [ ] **Step 13.3: Verify visually**

```bash
npm run dev
```
Open the cabinet, launch FLIPPER. Confirm:
- DMD strip at top with score `0000000`, `BALL 1  X1`
- Portrait playfield is visible with cyan outline walls, three pink pop bumpers, yellow slingshots, three cyan drop-targets, white flipper bars near the bottom
- Bezels show `B O N U S` letters (dim) on the left and 3 cyan drop-progress squares + tilt meter + plunger gauge on the right
- No ball yet (we haven't spawned one)

- [ ] **Step 13.4: Commit**

```bash
git add src/games/flipper/render.ts src/games/flipper/index.ts
git commit -m "feat(flipper): renderer for DMD, bezels, playfield, fixtures, flippers"
```

---

### Task 14: GameInstance — full lifecycle (TDD + manual)

Tie input → physics → rules → state transitions for an actual playable 3-ball game.

**Files:**
- Modify: `src/games/flipper/index.ts`
- Test: `tests/games/flipper/index.test.ts`

- [ ] **Step 14.1: Failing test**

Create `tests/games/flipper/index.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { advanceFrame, drainAndProgress } from '../../../src/games/flipper/index.js';
import { createInitialState } from '../../../src/games/flipper/entities.js';

describe('drainAndProgress', () => {
  it('removes drained balls and decrements ball count when last drains', () => {
    const s = createInitialState(0);
    s.balls = [
      { pos: { x: 100, y: 1000 }, vel: { x: 0, y: 0 }, radius: 7, alive: true },
    ];
    s.phase = { kind: 'inPlay' };
    drainAndProgress(s);
    expect(s.balls.length).toBe(0);
    expect(s.phase.kind === 'bonusCount').toBe(true);
  });

  it('progresses to gameOver after 3 balls', () => {
    const s = createInitialState(0);
    s.ball = 3;
    s.balls = [{ pos: { x: 0, y: 1000 }, vel: { x: 0, y: 0 }, radius: 7, alive: true }];
    s.phase = { kind: 'inPlay' };
    drainAndProgress(s);
    // After bonus countdown phase ends, advanceFrame should transition to gameOver
    s.bonus.countingDown = false;
    advanceFrame(s, 16, { left: false, right: false, plunger: false, nudge: 'none', start: false });
    expect(s.phase.kind === 'gameOver').toBe(true);
  });
});
```

- [ ] **Step 14.2: Run — fail**

```bash
npx vitest run tests/games/flipper/index.test.ts
```
Expected: FAIL — exports missing.

- [ ] **Step 14.3: Implement `advanceFrame` and `drainAndProgress` and rewrite `tick`**

Replace `src/games/flipper/index.ts` body with:

```ts
import type {
  GameModule, GameInstance, GameHost, Services, InputFrame,
} from '../../runtime/GameModule.js';
import {
  CANVAS_W, BALL_R, PF_W, PF_H,
  BALLS_PER_GAME,
  createInitialState, type GameState,
} from './entities.js';
import { renderScene } from './render.js';
import { resolveBallBall } from './physics.js';
import {
  stepBallsWithFixtures, detectTriggers,
  type FixtureEvent, type TriggerEvent,
} from './simulation.js';
import { tickFlipper, cradleClamp } from './flippers.js';
import {
  plungerCharge, plungerRelease,
  applyNudge, tickTilt,
  processFixtureEvents, processTriggerEvents,
  startBonusCount, tickBonusCount,
  tickSaucer,
} from './rules.js';

export interface ResolvedInput {
  left: boolean;
  right: boolean;
  plunger: boolean;
  nudge: 'none' | 'left' | 'right' | 'up';
  start: boolean;
}

function resolveInput(input: InputFrame): ResolvedInput {
  return {
    left: input.held.has('left'),
    right: input.held.has('right'),
    plunger: input.held.has('down'),
    nudge: input.pressed.has('a') ? 'left'
         : input.pressed.has('b') ? 'right'
         : input.pressed.has('up') ? 'up'
         : 'none',
    start: input.pressed.has('start'),
  };
}

export function advanceFrame(s: GameState, dtMs: number, ri: ResolvedInput): {
  fixtureEvents: FixtureEvent[];
  triggerEvents: TriggerEvent[];
} {
  s.tMs += dtMs;
  // Phase logic
  if (s.phase.kind === 'ready') {
    s.phase.remainingMs -= dtMs;
    if (s.phase.remainingMs <= 0) {
      // Spawn the ball into the shooter lane
      s.balls = [{
        pos: { x: PF_W - 11, y: PF_H - 60 },
        vel: { x: 0, y: 0 }, radius: BALL_R, alive: true,
      }];
      s.phase = { kind: 'inPlay' };
    }
    return { fixtureEvents: [], triggerEvents: [] };
  }
  if (s.phase.kind === 'bonusCount') {
    tickBonusCount(s, dtMs);
    s.phase.remainingMs -= dtMs;
    if (!s.bonus.countingDown && s.phase.remainingMs <= 0) {
      // Move to next ball or game over
      if (s.ball >= BALLS_PER_GAME) {
        s.phase = { kind: 'gameOver', remainingMs: 2500 };
      } else {
        s.ball++;
        s.bonus = { letters: 0, bankClears: 0, countingDown: false, remaining: 0 };
        s.nudge.tilted = false;
        s.fixtures.rolloverLanes.forEach(l => { l.lit = 'off'; });
        s.phase = { kind: 'ready', remainingMs: 1500 };
      }
    }
    return { fixtureEvents: [], triggerEvents: [] };
  }
  if (s.phase.kind === 'gameOver') {
    s.phase.remainingMs -= dtMs;
    return { fixtureEvents: [], triggerEvents: [] };
  }

  // inPlay
  // Inputs → state
  if (s.nudge.tilted) {
    s.flippers.left.held = false;
    s.flippers.right.held = false;
  } else {
    s.flippers.left.held = ri.left;
    s.flippers.right.held = ri.right;
  }
  tickFlipper(s.flippers.left, dtMs / 1000);
  tickFlipper(s.flippers.right, dtMs / 1000);

  s.plunger.charging = ri.plunger;
  plungerCharge(s, dtMs);
  if (!ri.plunger && s.plunger.charge > 0) {
    const v = plungerRelease(s);
    // Find a ball in the shooter lane and impart upward velocity
    const sb = s.balls.find(b => b.alive && b.pos.x > PF_W - 30 && b.pos.y > PF_H - 110);
    if (sb) {
      sb.vel.y = -v;
      s.sfxQueue.push('plunger-release');
    }
  }

  if (ri.nudge !== 'none') applyNudge(s, ri.nudge, 100);
  tickTilt(s, dtMs);

  // Physics step
  const prevPositions = s.balls.map(b => ({ ...b.pos }));
  const fixtureEvents: FixtureEvent[] = [];
  stepBallsWithFixtures(s.balls, dtMs / 1000, s.fixtures, s.flippers, fixtureEvents);
  // Cradle clamp
  for (const b of s.balls) {
    cradleClamp(b, s.flippers.left);
    cradleClamp(b, s.flippers.right);
  }
  // Ball-ball
  for (let i = 0; i < s.balls.length; i++) {
    for (let j = i + 1; j < s.balls.length; j++) {
      resolveBallBall(s.balls[i], s.balls[j]);
    }
  }
  // Triggers
  const triggerEvents = detectTriggers(prevPositions, s.fixtures, s.balls);
  // Saucer eject housekeeping
  tickSaucer(s, dtMs);

  // Rules
  processFixtureEvents(s, fixtureEvents);
  processTriggerEvents(s, triggerEvents);

  // Drains
  drainAndProgress(s);

  return { fixtureEvents, triggerEvents };
}

export function drainAndProgress(s: GameState): void {
  // Mark balls below drain
  for (const b of s.balls) {
    if (b.alive && b.pos.y > PF_H + 30) {
      b.alive = false;
      s.sfxQueue.push('life-lost');
    }
  }
  s.balls = s.balls.filter(b => b.alive);
  // Multiball ends when down to 1
  if (s.multiball.active && s.balls.length <= 1) {
    s.multiball.active = false;
    s.multiball.jackpotLit = false;
  }
  if (s.balls.length === 0 && s.phase.kind === 'inPlay') {
    startBonusCount(s);
  }
}

class FlipperInstance implements GameInstance {
  private state: GameState;
  private paused = false;

  constructor(_host: GameHost, private services: Services) {
    const high = services.scores.get()[0]?.score ?? 0;
    this.state = createInitialState(high);
    services.audio.play('start-game');
  }

  tick(dtMs: number, input: InputFrame): void {
    if (this.paused) return;
    const ri = resolveInput(input);
    advanceFrame(this.state, dtMs, ri);
    // Flush queued SFX
    for (const sfx of this.state.sfxQueue) this.services.audio.play(sfx);
    this.state.sfxQueue.length = 0;
    if (this.state.phase.kind === 'gameOver' && this.state.phase.remainingMs <= 0) {
      this.services.exit('gameover', this.state.score);
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    renderScene(ctx, this.state);
    if (this.paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, CANVAS_W, 480);
      ctx.fillStyle = '#FFE66D';
      ctx.font = '14px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', CANVAS_W / 2, 240);
      ctx.textAlign = 'start';
    }
  }

  pause(): void { this.paused = true; }
  resume(): void { this.paused = false; }
  teardown(): void {}
}

const flipper: GameModule = {
  meta: {
    id: 'flipper',
    title: 'FLIPPER',
    paletteHint: ['#0A0014', '#FF2A6D', '#05D9E8', '#FFE66D'],
  },
  mount(host, services) { return new FlipperInstance(host, services); },
};

export default flipper;
```

- [ ] **Step 14.4: Run unit tests — pass**

```bash
npx vitest run tests/games/flipper
```
Expected: all tests pass.

- [ ] **Step 14.5: Manual playtest**

```bash
npm run dev
```
Open cabinet → FLIPPER. Confirm:
- After ~1.5s the ball appears in the shooter lane (right edge)
- Holding `down` charges the plunger gauge; releasing fires the ball upward
- Left/right arrow keys flip the flippers
- Hitting a pop bumper bumps the ball; score ticks up
- Hitting all three drop targets advances the multiplier on the DMD
- Drain → bonus countdown plays → next ball spawns
- After 3 drains → game over → returns to cabinet (high-score entry if qualifying)

- [ ] **Step 14.6: Commit**

```bash
git add src/games/flipper tests/games/flipper
git commit -m "feat(flipper): full game loop — input, physics, rules, lifecycle"
```

---

### Task 15: Audio synthesis for the new SFX

Add waveform synthesis for each pinball SFX in `ChiptuneAudio.ts`. Style match the existing entries (square + noise, short envelopes).

**Files:**
- Modify: `src/audio/ChiptuneAudio.ts`

- [ ] **Step 15.1: Read the existing pattern**

Open `src/audio/ChiptuneAudio.ts` and find the `play()` switch. Note how an existing entry like `'paddle-bounce'` or `'wall-bounce'` is synthesised — keep the same helper API (e.g., `this.beep(freq, durMs, type)` or whatever exists).

- [ ] **Step 15.2: Add cases for each pinball SFX**

In the `play()` switch (or wherever individual SFX are defined), add the following cases. Keep helpers consistent with the file's existing style — these snippets assume helpers like `this.beep`, `this.noise`, and `this.sweep`. Adapt names to match what already exists in the file:

```ts
case 'flipper':
  this.beep(180, 30, 'square');
  break;
case 'bumper':
  this.beep(800, 40, 'square');
  this.noise(20);
  break;
case 'slingshot':
  this.beep(1200, 25, 'square');
  this.noise(15);
  break;
case 'drop-target':
  this.beep(600, 60, 'square');
  break;
case 'spinner':
  this.beep(2200, 12, 'square');
  break;
case 'lock-saucer':
  this.sweep(400, 800, 200, 'square');
  break;
case 'multiball-start':
  this.beep(440, 80, 'square');
  setTimeout(() => this.beep(660, 80, 'square'), 80);
  setTimeout(() => this.beep(880, 120, 'square'), 160);
  break;
case 'jackpot':
  this.beep(880, 120, 'square');
  setTimeout(() => this.beep(1100, 120, 'square'), 120);
  break;
case 'tilt-warning':
  this.beep(220, 100, 'square');
  break;
case 'tilt':
  this.sweep(330, 80, 400, 'square');
  break;
case 'plunger-release':
  this.sweep(80, 220, 220, 'square');
  break;
case 'bonus-count':
  this.beep(660, 25, 'square');
  break;
```

If the file uses raw WebAudio instead of helpers, write the equivalent oscillator+envelope code matching the existing pattern.

- [ ] **Step 15.3: Verify in dev**

```bash
npm run dev
```
Open FLIPPER, play one ball — confirm distinct sounds for flipper, bumper, slingshot, drop target, plunger release.

- [ ] **Step 15.4: Commit**

```bash
git add src/audio/ChiptuneAudio.ts
git commit -m "feat(flipper): synth SFX for flipper, bumper, slingshot, plunger, etc."
```

---

### Task 16: Attract mode

Deterministic 25-second loop using a recorded input track.

**Files:**
- Create: `src/games/flipper/attract.ts`
- Modify: `src/games/flipper/index.ts` to expose `attract`

- [ ] **Step 16.1: Implement `attract.ts`**

Create `src/games/flipper/attract.ts`:

```ts
import type { AttractHandle } from '../../runtime/GameModule.js';
import { createInitialState, CANVAS_W, type GameState } from './entities.js';
import { renderScene } from './render.js';
import { advanceFrame, type ResolvedInput } from './index.js';

interface InputEvent { tMs: number; input: Partial<ResolvedInput> }

const TRACK: InputEvent[] = [
  { tMs:    0, input: { plunger: true } },
  { tMs: 1000, input: { plunger: false } },         // skill-shot release
  { tMs: 2000, input: { left: true } },
  { tMs: 2120, input: { left: false } },
  { tMs: 3500, input: { right: true } },
  { tMs: 3620, input: { right: false } },
  { tMs: 5500, input: { left: true } },
  { tMs: 5620, input: { left: false } },
  { tMs: 8000, input: { right: true } },
  { tMs: 8200, input: { right: false } },
  { tMs:11000, input: { plunger: true } },
  { tMs:11800, input: { plunger: false } },
  { tMs:14000, input: { left: true } },
  { tMs:14150, input: { left: false } },
  { tMs:17000, input: { right: true } },
  { tMs:17200, input: { right: false } },
];
const LOOP_MS = 25000;

const DEFAULT_INPUT: ResolvedInput = {
  left: false, right: false, plunger: false, nudge: 'none', start: false,
};

export function makeAttract(_canvas: HTMLCanvasElement): AttractHandle {
  let state: GameState = createInitialState(0);
  let elapsed = 0;
  let trackIdx = 0;
  let current: ResolvedInput = { ...DEFAULT_INPUT };

  return {
    tick(dtMs: number) {
      elapsed += dtMs;
      if (elapsed >= LOOP_MS) {
        // Restart loop
        state = createInitialState(0);
        elapsed = 0;
        trackIdx = 0;
        current = { ...DEFAULT_INPUT };
      }
      while (trackIdx < TRACK.length && TRACK[trackIdx].tMs <= elapsed) {
        current = { ...current, ...TRACK[trackIdx].input };
        trackIdx++;
      }
      advanceFrame(state, dtMs, current);
      state.sfxQueue.length = 0;  // attract is silent
    },
    render(ctx: CanvasRenderingContext2D) {
      renderScene(ctx, state);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(0, 0, CANVAS_W, 56);
      ctx.fillStyle = '#FF2A6D';
      ctx.font = '20px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('FLIPPER', CANVAS_W / 2, 36);
      ctx.textAlign = 'start';
    },
    teardown() {},
  };
}
```

- [ ] **Step 16.2: Wire `attract` into the module**

In `src/games/flipper/index.ts`, import and expose:

```ts
import { makeAttract } from './attract.js';
// …
const flipper: GameModule = {
  meta: { /* …unchanged… */ },
  mount(host, services) { return new FlipperInstance(host, services); },
  attract(canvas) { return makeAttract(canvas); },
};
```

- [ ] **Step 16.3: Verify in dev**

```bash
npm run dev
```
On the cabinet, hover over `FLIPPER` (or wait for attract autoplay if the cabinet does that) — confirm a ball moves around the table without input.

- [ ] **Step 16.4: Commit**

```bash
git add src/games/flipper/attract.ts src/games/flipper/index.ts
git commit -m "feat(flipper): attract mode with deterministic input track"
```

---

### Task 17: Polished cabinet thumbnail + final QA

Replace the placeholder thumbnail with a procedural pinball-themed icon, then run the full QA pass.

**Files:**
- Modify: `src/shell/cabinet/thumbnails.ts`

- [ ] **Step 17.1: Replace placeholder thumbnail**

In `src/shell/cabinet/thumbnails.ts`, replace the `flipper` entry placeholder from Task 1 with:

```ts
flipper: (ctx, w, h) => {
  // Dark playfield background
  ctx.fillStyle = '#0A0014';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#1A0030';
  ctx.fillRect(w * 0.12, h * 0.10, w * 0.76, h * 0.85);

  // Pop bumper
  ctx.fillStyle = '#FF2A6D';
  ctx.beginPath();
  ctx.arc(w * 0.50, h * 0.32, h * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1, h * 0.012);
  ctx.stroke();

  // Ball
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(w * 0.55, h * 0.55, h * 0.05, 0, Math.PI * 2);
  ctx.fill();

  // Two flipper bars near bottom
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = h * 0.05;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(w * 0.32, h * 0.78);
  ctx.lineTo(w * 0.46, h * 0.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w * 0.68, h * 0.78);
  ctx.lineTo(w * 0.54, h * 0.85);
  ctx.stroke();
  ctx.lineCap = 'butt';

  // Title
  ctx.fillStyle = '#FFE66D';
  ctx.font = `${Math.floor(h * 0.10)}px "Press Start 2P", monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('FLIPPER', w / 2, h * 0.96);
  ctx.textAlign = 'start';
},
```

- [ ] **Step 17.2: Run typecheck, tests, and build**

```bash
npm run typecheck
npx vitest run
npm run build
```
Expected: all pass.

- [ ] **Step 17.3: Full manual playtest checklist**

Run `npm run dev` and verify each acceptance criterion from the spec:

- [ ] FLIPPER launches from cabinet, plays a 3-ball game, returns on game over
- [ ] Hard flipper shot at any angle does not tunnel through walls/posts/fixtures
- [ ] Live catch, drop catch, and backhand shots are reproducible
- [ ] Drop-target bank clears advance the multiplier on the DMD; multiplier persists across balls
- [ ] Two saucer locks start a 3-ball multiball; jackpot scores 25,000 on bank-clear; multiball ends at 1 ball
- [ ] 3 nudges within 800 ms triggers TILT; flippers go dead until drain
- [ ] Skill-shot band on first ball awards 5,000 pts
- [ ] High-score entry triggers when score qualifies
- [ ] Attract loop runs cleanly for ≥ 5 minutes without state divergence

If any checkbox fails, file a follow-up task — do not extend this plan inline.

- [ ] **Step 17.4: Commit**

```bash
git add src/shell/cabinet/thumbnails.ts
git commit -m "feat(flipper): polished cabinet thumbnail and final QA pass"
```

---

## Summary

**Total tasks:** 17
**TDD coverage:** Tasks 3–12 and 14 are test-first.
**Manual verification gates:** 1.7, 13.3, 14.5, 15.3, 16.3, 17.3.
**Files created:** 8 source + 4 test.
**Files modified:** 4.
