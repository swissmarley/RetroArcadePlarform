# Paperboy Arcade Loop — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an NES-style Paperboy game as a GameModule for the RetroArcadePlatform — endless scrolling street with house delivery, obstacles, and progressive difficulty.

**Architecture:** Six files under `src/games/paperboy/` following the Pacman/DK pattern. `entities.ts` defines all types and constants. `sprites.ts` draws the paperboy and obstacles programmatically with Canvas2D. `street.ts` generates houses and obstacles procedurally. `render.ts` composes the full frame. `index.ts` wires the GameModule with the full state machine. `attract.ts` provides a scripted demo loop.

**Tech Stack:** TypeScript, Canvas2D (no external deps), Vitest for tests.

---

### Task 1: Add Paperboy SFX names

**Files:**
- Modify: `src/runtime/GameModule.ts`
- Modify: `src/audio/ChiptuneAudio.ts`

- [ ] **Step 1: Add SFX names to the `SfxName` union type**

In `src/runtime/GameModule.ts`, add after `'pac-power'`:

```typescript
  | 'paper-throw'
  | 'paper-hit'
  | 'paper-miss'
  | 'bike-crash';
```

- [ ] **Step 2: Add recipes to ChiptuneAudio.ts**

In `src/audio/ChiptuneAudio.ts`, add to the `RECIPES` object:

```typescript
  'paper-throw':  { type: 'square',   freqStart: 440,  freqEnd: 660,  durationMs: 80,  gainPeak: 0.15 },
  'paper-hit':    { type: 'square',   freqStart: 880,  freqEnd: 440,  durationMs: 60,  gainPeak: 0.18 },
  'paper-miss':   { type: 'sawtooth', freqStart: 220,  freqEnd: 110,  durationMs: 100, gainPeak: 0.15 },
  'bike-crash':   { type: 'sawtooth', freqStart: 330,  freqEnd: 55,   durationMs: 250, gainPeak: 0.30 },
```

- [ ] **Step 3: Commit**

```bash
git add src/runtime/GameModule.ts src/audio/ChiptuneAudio.ts
git commit -m "feat: add Paperboy SFX names and audio recipes"
```

---

### Task 2: Create entities.ts — types, constants, obstacle factory

**Files:**
- Create: `src/games/paperboy/entities.ts`

- [ ] **Step 1: Write the file**

```typescript
// ─── Screen dimensions ──────────────────────────────────────────────────────
export const CANVAS_W = 640;
export const CANVAS_H = 480;

// ─── Street layout ──────────────────────────────────────────────────────────
export const STREET_LEFT = 80;    // left edge of street
export const STREET_RIGHT = 560;  // right edge of street
export const SIDEWALK_W = 60;     // width of sidewalk on each side
export const CURB_Y = 120;        // top of street surface from screen top
export const STREET_BOTTOM = 440; // bottom of street

// Paperboy's fixed screen position (near bottom-center)
export const PB_SCREEN_X = CANVAS_W / 2;
export const PB_SCREEN_Y = STREET_BOTTOM - 30;

// ─── House dimensions ───────────────────────────────────────────────────────
export const HOUSE_W = 64;
export const HOUSE_H = 48;
export const DOORSTEP_W = 16;
export const DOORSTEP_H = 8;

// ─── Scoring ────────────────────────────────────────────────────────────────
export const SCORE_SUBSCRIBER = 250;
export const SCORE_PERFECT = 500;
export const SCORE_NONSUB_HIT = -250;
export const SCORE_NONSUB_WINDOW = -500;
export const EXTRA_LIFE_SCORE = 10_000;

// ─── Papers ─────────────────────────────────────────────────────────────────
export const MAX_PAPERS = 10;

// ─── Progression ────────────────────────────────────────────────────────────
export const BASE_SCROLL_SPEED = 0.06;  // px/ms
export const MAX_SCROLL_SPEED = 0.22;
export const SPEED_RAMP_SCORE = 50_000; // score at which max speed reached

// ─── Obstacle types ─────────────────────────────────────────────────────────
export type ObstacleType = 'tire' | 'dog' | 'rcCar' | 'skateboarder' | 'cat';

export interface ObstacleDef {
  type: ObstacleType;
  unlockScore: number;
  speed: number;        // px/ms horizontal movement
  width: number;
  height: number;
}

export const OBSTACLE_DEFS: Record<ObstacleType, ObstacleDef> = {
  tire:         { type: 'tire',         unlockScore: 0,     speed: 0.08, width: 20, height: 20 },
  dog:          { type: 'dog',          unlockScore: 0,     speed: 0.10, width: 24, height: 16 },
  rcCar:        { type: 'rcCar',        unlockScore: 2000,  speed: 0.12, width: 22, height: 14 },
  skateboarder: { type: 'skateboarder', unlockScore: 5000,  speed: 0.14, width: 20, height: 24 },
  cat:          { type: 'cat',          unlockScore: 8000,  speed: 0.16, width: 18, height: 14 },
};

// ─── Obstacle instance ──────────────────────────────────────────────────────
export interface Obstacle {
  type: ObstacleType;
  x: number;         // screen x
  worldY: number;    // world y (positive = further up the street)
  dx: number;        // horizontal speed and direction
  wobblePhase: number; // for zig-zag / bounce patterns
}

// ─── House ──────────────────────────────────────────────────────────────────
export interface House {
  x: number;           // screen x (left edge of house)
  worldY: number;      // world y (0 = just spawned at top)
  side: 'left' | 'right';
  subscriber: boolean;
  delivered: boolean;
  hit: boolean;
  color: string;       // procedurally assigned house color
}

// ─── Paper ──────────────────────────────────────────────────────────────────
export interface Paper {
  x: number;
  y: number;
  worldY: number;
  targetX: number;
  targetY: number;
  side: 'left' | 'right';
  t: number;           // 0→1 flight progress
}

// ─── Paperboy state ─────────────────────────────────────────────────────────
export interface PaperboyState {
  x: number;       // screen x
  y: number;       // screen y
  speed: number;   // current scroll speed multiplier (0 = stopped, 1 = base, 2 = fast)
  steer: number;   // -1 (left), 0 (center), 1 (right)
  papers: number;  // remaining papers in current bundle
  alive: boolean;
  deathTimer: number; // countdown during death animation
}

export function createPaperboy(): PaperboyState {
  return {
    x: PB_SCREEN_X,
    y: PB_SCREEN_Y,
    speed: 1,
    steer: 0,
    papers: MAX_PAPERS,
    alive: true,
    deathTimer: 0,
  };
}

// ─── Street scroll state ────────────────────────────────────────────────────
export interface StreetScroll {
  offset: number;       // cumulative world scroll in px
  houses: House[];
  obstacles: Obstacle[];
  papers: Paper[];
  nextHouseY: number;   // worldY value for next house spawn
  nextObstacleY: number;
  obstacleInterval: number;  // px between obstacle spawns (decreases with score)
}

// ─── Game state ─────────────────────────────────────────────────────────────
export type TopPhase =
  | { kind: 'ready'; remainingMs: number }
  | { kind: 'playing' }
  | { kind: 'dying'; remainingMs: number }
  | { kind: 'over'; remainingMs: number };

export interface GameState {
  phase: TopPhase;
  score: number;
  highScore: number;
  lives: number;
  extraLifeNext: number;  // next score threshold for extra life
  paperboy: PaperboyState;
  street: StreetScroll;
  housesDelivered: number;
  housesTotal: number;
  difficulty: number;     // 0→1, increases with score
  unlockedObstacles: Set<ObstacleType>;
  lastSfx: string | null; // sfx to play this frame (cleared after play)
}

// ─── Timing constants ───────────────────────────────────────────────────────
export const READY_MS = 2000;
export const DEATH_MS = 1000;
export const OVER_MS = 2000;

// ─── Helpers ────────────────────────────────────────────────────────────────

export function clampSteer(steer: number, speed: number): number {
  // Steering is harder at higher speeds
  const maxSteer = 1.0 + speed * 0.3;
  return Math.max(-maxSteer, Math.min(maxSteer, steer));
}

export function aabbOverlap(
  ax: number, ay: number, aw: number, ah: number,
  bx: number, by: number, bw: number, bh: number,
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/games/paperboy/entities.ts
git commit -m "feat(paperboy): add entities types, constants, and helpers"
```

---

### Task 3: Create sprites.ts — programmatic sprite rendering

**Files:**
- Create: `src/games/paperboy/sprites.ts`

- [ ] **Step 1: Write the file**

```typescript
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
  const spokeAngle = (frame * Math.PI) / 2;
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
      ctx.fillStyle = '#333';
      ctx.beginPath();
      // Bouncing tire
      const bounce = Math.abs(Math.sin(wobblePhase * 3)) * 4;
      ctx.arc(0, -bounce, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#555';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Tread marks
      ctx.strokeStyle = '#555';
      ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6 - bounce);
        ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9 - bounce);
        ctx.stroke();
      }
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

const HOUSE_COLORS = ['#c0392b', '#2980b9', '#8e44ad', '#e67e22', '#1abc9c', '#f1c40f'];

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

export function drawStreet(ctx: CanvasRenderingContext2D): void {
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

  // Center line dashes
  ctx.fillStyle = '#ffe600';
  for (let sy = (120 + ((0) % 40)); sy < 480; sy += 40) {
    ctx.fillRect(316, sy, 8, 20);
  }

  // Curbs
  ctx.fillStyle = '#999';
  ctx.fillRect(80, 120, 4, 360);
  ctx.fillRect(556, 120, 4, 360);
}
```

- [ ] **Step 2: Commit**

```bash
git add src/games/paperboy/sprites.ts
git commit -m "feat(paperboy): add programmatic sprite rendering"
```

---

### Task 4: Create street.ts — procedural street generation

**Files:**
- Create: `src/games/paperboy/street.ts`

- [ ] **Step 1: Write the file**

```typescript
import type {
  House, Obstacle, ObstacleType, StreetScroll,
} from './entities.js';
import {
  STREET_LEFT, STREET_RIGHT, CURB_Y,
  HOUSE_W, OBSTACLE_DEFS, MAX_PAPERS,
  PB_SCREEN_X, PB_SCREEN_Y,
} from './entities.js';

const HOUSE_COLORS = ['#c0392b', '#2980b9', '#8e44ad', '#e67e22', '#1abc9c', '#f1c40f'];
const SPAWN_AHEAD = 800; // px ahead of screen to spawn things in world space

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function createStreet(): StreetScroll {
  return {
    offset: 0,
    houses: [],
    obstacles: [],
    papers: [],
    nextHouseY: 200,    // spawn first house 200px ahead
    nextObstacleY: 600,  // obstacles start a bit later
    obstacleInterval: 500,
  };
}

function spawnHouse(worldY: number, difficulty: number): House {
  const side = Math.random() < 0.5 ? 'left' : 'right';
  // More non-subscribers at higher difficulty
  const nonSubChance = 0.2 + difficulty * 0.4;
  const subscriber = Math.random() > nonSubChance;
  const x = side === 'left'
    ? 20 + Math.random() * 20
    : 560 - HOUSE_W - Math.random() * 20;

  return {
    x,
    worldY,
    side,
    subscriber,
    delivered: false,
    hit: false,
    color: pick(HOUSE_COLORS),
  };
}

function spawnObstacle(
  worldY: number,
  difficulty: number,
  unlocked: Set<ObstacleType>,
): Obstacle {
  // Only spawn types that have been unlocked
  const available = Object.values(OBSTACLE_DEFS).filter(
    def => unlocked.has(def.type),
  );
  if (available.length === 0) {
    available.push(OBSTACLE_DEFS.tire); // fallback, always have tire
  }

  const def = pick(available);
  const x = 80 + Math.random() * 400;

  return {
    type: def.type,
    x,
    worldY,
    dx: (Math.random() > 0.5 ? 1 : -1) * def.speed,
    wobblePhase: Math.random() * Math.PI * 2,
  };
}

export function tickStreet(
  street: StreetScroll,
  scrollSpeed: number,
  dtMs: number,
  difficulty: number,
  score: number,
  unlockedObstacles: Set<ObstacleType>,
): void {
  const dY = scrollSpeed * dtMs;
  street.offset += dY;

  // Move all entities with the world scroll
  for (const h of street.houses) h.worldY += dY;
  for (const o of street.obstacles) {
    o.worldY += dY;
    o.x += o.dx * dtMs;
    // Bounce off street edges
    if (o.x < STREET_LEFT + 4 || o.x > STREET_RIGHT - 24) {
      o.dx *= -1;
      o.x = Math.max(STREET_LEFT + 4, Math.min(STREET_RIGHT - 24, o.x));
    }
  }
  for (const p of street.papers) {
    p.worldY += dY;
    p.t = Math.min(1, p.t + 0.004 * dtMs); // flight duration ~250ms
    // Arc: start at paperboy position, end at doorstep
    const t = p.t;
    p.x = PB_SCREEN_X + (p.targetX - PB_SCREEN_X) * t;
    p.y = PB_SCREEN_Y + (p.targetY - PB_SCREEN_Y) * t - Math.sin(t * Math.PI) * 40;
  }

  // Remove off-screen entities (below screen bottom)
  street.houses = street.houses.filter(
    h => h.worldY - street.offset < 600 && h.worldY - street.offset > -200,
  );
  street.obstacles = street.obstacles.filter(
    o => o.worldY - street.offset < 600 && o.worldY - street.offset > -100,
  );
  // Papers that reached destination or went off screen
  street.papers = street.papers.filter(p => p.t < 1);

  // Spawn new houses ahead
  const spawnThreshold = street.offset + 600;
  while (street.nextHouseY < spawnThreshold) {
    const house = spawnHouse(street.nextHouseY, difficulty);
    street.houses.push(house);
    street.nextHouseY += 80 + Math.random() * 60;
  }

  // Spawn obstacles ahead
  while (street.nextObstacleY < spawnThreshold) {
    const obs = spawnObstacle(street.nextObstacleY, difficulty, unlockedObstacles);
    street.obstacles.push(obs);
    // Interval decreases with difficulty
    const interval = street.obstacleInterval * (1 - difficulty * 0.6);
    street.nextObstacleY += interval + Math.random() * 100;
  }
}

export function throwPaper(
  street: StreetScroll,
  side: 'left' | 'right',
  paperboyX: number,
): boolean {
  // Find nearest undelivered subscriber house on the target side
  const targetHouses = street.houses.filter(
    h => h.side === side && !h.delivered,
  );

  if (targetHouses.length === 0) return false;

  // Target the nearest one (closest to screen bottom / paperboy)
  targetHouses.sort(
    (a, b) => Math.abs(a.worldY - street.offset - PB_SCREEN_Y)
           - Math.abs(b.worldY - street.offset - PB_SCREEN_Y),
  );
  const target = targetHouses[0]!;

  // Convert worldY to screenY for the target
  const screenY = CURB_Y + (target.worldY - street.offset);

  street.papers.push({
    x: PB_SCREEN_X,
    y: PB_SCREEN_Y,
    worldY: target.worldY,
    targetX: target.x + HOUSE_W / 2,
    targetY: screenY,
    side,
    t: 0,
  });

  return true;
}

export function checkPaperLandings(
  street: StreetScroll,
  score: number,
  sfx: string | null,
): { score: number; sfx: string | null } {
  let newScore = score;
  let newSfx = sfx;

  const landed = street.papers.filter(p => p.t >= 1);
  for (const paper of landed) {
    // Find matching house
    for (const house of street.houses) {
      if (house.delivered || house.hit) continue;
      if (house.side !== paper.side) continue;
      // Check proximity in world space
      const dist = Math.abs(house.worldY - paper.worldY);
      const dx = Math.abs(paper.targetX - (house.x + HOUSE_W / 2));
      if (dist < 60 && dx < 50) {
        if (house.subscriber) {
          const perfect = dx < 12;
          newScore += perfect ? 500 : 250;
          newSfx = 'paper-hit';
        } else {
          newScore -= 250;
          newSfx = 'paper-miss';
        }
        house.hit = true;
        house.delivered = true;
        break;
      }
    }
  }

  return { score: newScore, sfx: newSfx };
}
```

- [ ] **Step 2: Commit**

```bash
git add src/games/paperboy/street.ts
git commit -m "feat(paperboy): add procedural street generation"
```

---

### Task 5: Create render.ts — full scene rendering

**Files:**
- Create: `src/games/paperboy/render.ts`

- [ ] **Step 1: Write the file**

```typescript
import type { GameState, Obstacle, House, Paper } from './entities.js';
import {
  CANVAS_W, CANVAS_H, CURB_Y, STREET_BOTTOM,
  STREET_LEFT, STREET_RIGHT, HOUSE_W, HOUSE_H,
} from './entities.js';
import {
  drawPaperboy, drawObstacle, drawHouse, drawPaper,
  drawSky, drawStreet,
} from './sprites.js';

export function renderScene(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  animFrame: number,
): void {
  ctx.save();

  // Background
  drawSky(ctx);
  drawStreet(ctx);

  const { street } = state;

  // ─── Houses ──────────────────────────────────────────────────────────
  for (const house of street.houses) {
    const screenY = CURB_Y + (house.worldY - street.offset);
    // Skip houses off screen
    if (screenY < -HOUSE_H || screenY > CANVAS_H + HOUSE_H) continue;

    // Scale houses based on distance (perspective)
    const distFromBottom = screenY - CANVAS_H / 2;
    const scale = 1 - (distFromBottom / CANVAS_H) * 0.3;

    ctx.save();
    if (scale !== 1) {
      ctx.translate(house.x + HOUSE_W / 2, screenY + HOUSE_H / 2);
      ctx.scale(scale, scale);
      ctx.translate(-HOUSE_W / 2, -HOUSE_H / 2);
      drawHouse(ctx, 0, 0, house.color, house.subscriber, house.delivered);
    } else {
      drawHouse(ctx, house.x, screenY, house.color, house.subscriber, house.delivered);
    }
    ctx.restore();
  }

  // ─── Obstacles ───────────────────────────────────────────────────────
  for (const obs of street.obstacles) {
    const screenY = CURB_Y + (obs.worldY - street.offset);
    if (screenY < -30 || screenY > CANVAS_H + 30) continue;
    drawObstacle(ctx, obs.x, screenY, obs.type, obs.wobblePhase);
  }

  // ─── Papers in flight ────────────────────────────────────────────────
  for (const paper of street.papers) {
    const screenY = CURB_Y + (paper.worldY - street.offset);
    drawPaper(ctx, paper.x, screenY);
  }

  // ─── Paperboy ────────────────────────────────────────────────────────
  if (state.paperboy.alive || state.phase.kind === 'dying') {
    const pb = state.paperboy;
    // Flash during death
    if (state.phase.kind === 'dying') {
      const flash = Math.floor(state.phase.remainingMs / 100) % 2 === 0;
      if (!flash) {
        ctx.restore();
        return;
      }
    }
    drawPaperboy(ctx, pb.x, pb.y, pb.steer, animFrame);
  }

  // ─── HUD ─────────────────────────────────────────────────────────────
  drawHUD(ctx, state);

  // ─── Overlays ────────────────────────────────────────────────────────
  if (state.phase.kind === 'ready') {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#ffe600';
    ctx.font = '24px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('GO!', CANVAS_W / 2, CANVAS_H / 2);
    ctx.textAlign = 'start';
  }

  if (state.phase.kind === 'over') {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#ff0000';
    ctx.font = '18px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('GAME OVER', CANVAS_W / 2, CANVAS_H / 2 - 8);
    ctx.fillStyle = '#fff';
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.fillText(`FINAL SCORE: ${state.score}`, CANVAS_W / 2, CANVAS_H / 2 + 20);
    ctx.textAlign = 'start';
  }

  ctx.restore();
}

function drawHUD(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.save();
  // Semi-transparent HUD background
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(0, 0, CANVAS_W, 20);

  ctx.fillStyle = '#fff';
  ctx.font = '9px "Press Start 2P", monospace';

  const scoreStr = String(state.score).padStart(7, '0');
  ctx.fillText(`SCORE:${scoreStr}`, 8, 14);

  ctx.fillText(`HOUSES:${state.housesDelivered}`, 210, 14);

  // Lives as bike icons
  ctx.fillText('LIVES:', 370, 14);
  for (let i = 0; i < state.lives; i++) {
    ctx.fillText('🚲', 410 + i * 16, 14);
  }

  // Papers remaining
  const papers = state.paperboy.alive ? state.paperboy.papers : 0;
  ctx.fillText(`PAPERS:${papers}`, 500, 14);

  ctx.restore();
}
```

- [ ] **Step 2: Commit**

```bash
git add src/games/paperboy/render.ts
git commit -m "feat(paperboy): add full scene rendering with HUD and overlays"
```

---

### Task 6: Create index.ts — GameModule + PaperboyInstance (with state machine)

**Files:**
- Create: `src/games/paperboy/index.ts`

- [ ] **Step 1: Write the file**

```typescript
import type {
  GameModule, GameInstance, GameHost, Services, InputFrame,
} from '../../runtime/GameModule.js';
import {
  type GameState, type TopPhase, type ObstacleType,
  createPaperboy,
  createStreet,
  READY_MS, DEATH_MS, OVER_MS,
  MAX_PAPERS,
  EXTRA_LIFE_SCORE,
  BASE_SCROLL_SPEED, MAX_SCROLL_SPEED, SPEED_RAMP_SCORE,
  OBSTACLE_DEFS,
  CANVAS_W, CANVAS_H,
  STREET_LEFT, STREET_RIGHT,
} from './entities.js';
import { renderScene } from './render.js';
import { createStreet, tickStreet, throwPaper, checkPaperLandings } from './street.js';
import { makeAttract } from './attract.js';

// ─── Instance ──────────────────────────────────────────────────────────────

class PaperboyInstance implements GameInstance {
  private state: GameState;
  private paused = false;
  private animAccum = 0;
  private animFrame = 0;
  private sfxQueue: string | null = null;

  constructor(private host: GameHost, private services: Services) {
    const highScore = this.services.scores.get()[0]?.score ?? 0;

    this.state = {
      phase: { kind: 'ready', remainingMs: READY_MS },
      score: 0,
      highScore,
      lives: 3,
      extraLifeNext: EXTRA_LIFE_SCORE,
      paperboy: createPaperboy(),
      street: createStreet(),
      housesDelivered: 0,
      housesTotal: 0,
      difficulty: 0,
      unlockedObstacles: new Set<ObstacleType>(['tire', 'dog']),
      lastSfx: null,
    };

    this.services.audio.play('start-game');
  }

  // ─── Tick ────────────────────────────────────────────────────────────────

  tick(dtMs: number, input: InputFrame): void {
    if (this.paused) return;
    if (this.sfxQueue) {
      this.services.audio.play(this.sfxQueue as any);
      this.sfxQueue = null;
    }

    // Update difficulty based on score
    this.state.difficulty = Math.min(1, this.state.score / SPEED_RAMP_SCORE);

    // Obstacle unlocking
    for (const def of Object.values(OBSTACLE_DEFS)) {
      if (this.state.score >= def.unlockScore) {
        this.state.unlockedObstacles.add(def.type);
      }
    }

    this.animAccum += dtMs;
    if (this.animAccum >= 120) {
      this.animAccum -= 120;
      this.animFrame = (this.animFrame + 1) % 4;
    }

    switch (this.state.phase.kind) {
      case 'ready':
        this.tickReady(dtMs, input);
        break;
      case 'playing':
        this.tickPlaying(dtMs, input);
        break;
      case 'dying':
        this.tickDying(dtMs);
        break;
      case 'over':
        this.tickOver(dtMs);
        break;
    }
  }

  private tickReady(dtMs: number, _input: InputFrame): void {
    const t = this.state.phase as { kind: 'ready'; remainingMs: number };
    const rem = t.remainingMs - dtMs;
    this.state.phase = rem <= 0
      ? { kind: 'playing' }
      : { kind: 'ready', remainingMs: rem };
  }

  private tickPlaying(dtMs: number, input: InputFrame): void {
    const pb = this.state.paperboy;

    // ── Speed control (up/down) ──────────────────────────────────────
    if (input.held.has('up') || input.axis.y < -0.3) {
      pb.speed = Math.min(2, pb.speed + 0.02 * dtMs);
    } else if (input.held.has('down') || input.axis.y > 0.3) {
      pb.speed = Math.max(0.2, pb.speed - 0.02 * dtMs);
    }

    // ── Steering (left/right) ───────────────────────────────────────
    if (input.held.has('left') || input.axis.x < -0.3) {
      pb.steer = Math.max(-1, pb.steer - 0.06);
    } else if (input.held.has('right') || input.axis.x > 0.3) {
      pb.steer = Math.min(1, pb.steer + 0.06);
    } else {
      // Drift back to center
      pb.steer *= 0.9;
    }

    // Apply steering to position
    pb.x += pb.steer * 0.15 * dtMs;
    pb.x = Math.max(STREET_LEFT + 10, Math.min(STREET_RIGHT - 10, pb.x));

    // ── Throw papers (A = left, B = right) ──────────────────────────
    if (input.pressed.has('a') && pb.papers > 0) {
      const ok = throwPaper(this.state.street, 'left', pb.x);
      if (ok) {
        pb.papers--;
        this.sfxQueue = 'paper-throw';
      }
    }
    if (input.pressed.has('b') && pb.papers > 0) {
      const ok = throwPaper(this.state.street, 'right', pb.x);
      if (ok) {
        pb.papers--;
        this.sfxQueue = 'paper-throw';
      }
    }

    // Auto-refill papers when bundle exhausted
    if (pb.papers <= 0 && this.state.street.papers.length === 0) {
      pb.papers = MAX_PAPERS;
    }

    // ── Scroll speed calculation ────────────────────────────────────
    const speedFactor = BASE_SCROLL_SPEED
      + (MAX_SCROLL_SPEED - BASE_SCROLL_SPEED) * this.state.difficulty;
    const scrollSpeed = speedFactor * pb.speed * 60; // px per ms

    // ── Tick the street ─────────────────────────────────────────────
    tickStreet(
      this.state.street,
      scrollSpeed,
      dtMs,
      this.state.difficulty,
      this.state.score,
      this.state.unlockedObstacles,
    );

    // ── Check paper landings ────────────────────────────────────────
    const result = checkPaperLandings(
      this.state.street,
      this.state.score,
      this.sfxQueue,
    );
    if (result.score !== this.state.score) {
      this.state.score = result.score;
      if (result.sfx) this.sfxQueue = result.sfx;

      // Track deliveries
      const prevDelivered = this.state.housesDelivered;
      this.state.housesDelivered = this.state.street.houses.filter(
        h => h.subscriber && h.delivered,
      ).length;
      if (this.state.housesDelivered > prevDelivered) {
        this.services.vibrate?.([30]);
      }
    }

    // ── Collision with obstacles ────────────────────────────────────
    for (const obs of this.state.street.obstacles) {
      const obsScreenY = 120 + (obs.worldY - this.state.street.offset);
      const dx = Math.abs(pb.x - obs.x);
      const dy = Math.abs(pb.y - obsScreenY);
      const def = OBSTACLE_DEFS[obs.type];
      if (dx < (def.width / 2 + 10) && dy < (def.height / 2 + 12)) {
        // Crash!
        this.state.phase = { kind: 'dying', remainingMs: DEATH_MS };
        this.sfxQueue = 'bike-crash';
        this.services.audio.play('life-lost');
        this.services.vibrate?.([100]);
        break;
      }
    }

    // ── Extra life check ────────────────────────────────────────────
    if (this.state.score >= this.state.extraLifeNext) {
      this.state.lives++;
      this.state.extraLifeNext += EXTRA_LIFE_SCORE;
      this.services.audio.play('highscore');
    }
  }

  private tickDying(dtMs: number): void {
    const t = this.state.phase as { kind: 'dying'; remainingMs: number };
    const rem = t.remainingMs - dtMs;
    if (rem <= 0) {
      this.state.lives--;
      if (this.state.lives <= 0) {
        this.state.phase = { kind: 'over', remainingMs: OVER_MS };
        this.services.audio.play('gameover');
      } else {
        // Respawn
        this.state.paperboy = createPaperboy();
        this.state.street = createStreetObj();
        this.state.phase = { kind: 'ready', remainingMs: READY_MS };
        this.services.audio.play('start-game');
      }
    } else {
      this.state.phase = { kind: 'dying', remainingMs: rem };
    }
  }

  private tickOver(dtMs: number): void {
    const t = this.state.phase as { kind: 'over'; remainingMs: number };
    if (t.remainingMs <= 0) return;
    const rem = t.remainingMs - dtMs;
    if (rem <= 0) {
      this.state.phase = { kind: 'over', remainingMs: 0 };
      this.services.exit('gameover', this.state.score);
    } else {
      this.state.phase = { kind: 'over', remainingMs: rem };
    }
  }

  // ─── Render ──────────────────────────────────────────────────────────────

  render(ctx: CanvasRenderingContext2D): void {
    renderScene(ctx, this.state, this.animFrame);

    if (this.paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.fillStyle = '#ffe600';
      ctx.font = '14px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', CANVAS_W / 2, CANVAS_H / 2);
      ctx.textAlign = 'start';
    }
  }

  pause(): void { this.paused = true; }
  resume(): void { this.paused = false; }
  teardown(): void {}
}

// ─── Module export ─────────────────────────────────────────────────────────

const paperboy: GameModule = {
  meta: {
    id: 'paperboy',
    title: 'PAPERBOY',
    paletteHint: ['#ffe600', '#0000cc', '#50fa7b', '#cc0000'],
  },
  mount(host, services) { return new PaperboyInstance(host, services); },
  attract(canvas) { return makeAttract(canvas); },
};

export default paperboy;
```

- [ ] **Step 2: Commit**

```bash
git add src/games/paperboy/index.ts
git commit -m "feat(paperboy): add GameModule with full state machine"
```

---

### Task 7: Create attract.ts — scripted attract loop

**Files:**
- Create: `src/games/paperboy/attract.ts`

- [ ] **Step 1: Write the file**

```typescript
import type { AttractHandle } from '../../runtime/GameModule.js';
import { drawPaperboy, drawHouse, drawObstacle, drawSky, drawStreet } from './sprites.js';

const DURATION_MS = 7000;
const PB_Y = 410;

export function makeAttract(canvas: HTMLCanvasElement): AttractHandle {
  let elapsed = 0;

  return {
    tick: (dtMs: number) => {
      elapsed = Math.min(DURATION_MS, elapsed + dtMs);
    },
    render: (ctx: CanvasRenderingContext2D) => {
      ctx.save();

      // Background
      drawSky(ctx);
      drawStreet(ctx);

      // Two demo houses
      const houseLeftX = 30;
      const houseRightX = 530;
      const houseY = 280;
      drawHouse(ctx, houseLeftX, houseY, '#2980b9', true, true);
      drawHouse(ctx, houseRightX, houseY, '#c0392b', false, false);

      // Paperboy moving slowly left to right
      const t = Math.min(1, elapsed / DURATION_MS);
      const px = 100 + 400 * (Math.sin(t * Math.PI));
      const steer = Math.cos(t * Math.PI) * 0.5;
      const animFrame = Math.floor(elapsed / 120) % 4;

      drawPaperboy(ctx, px, PB_Y, steer, animFrame);

      // Dog obstacle running across
      if (elapsed > 1500 && elapsed < 5500) {
        const dogX = 80 + ((elapsed - 1500) / 4000) * 480;
        drawObstacle(ctx, dogX, 360, 'dog', elapsed / 150);
      }

      // Title card fade-in
      if (elapsed > 5500) {
        const alpha = Math.min(1, (elapsed - 5500) / 1000);
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#ffe600';
        ctx.font = '20px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('PAPERBOY', canvas.width / 2, canvas.height / 2);
        ctx.globalAlpha = 1;
        ctx.textAlign = 'start';
      }

      ctx.restore();
    },
    teardown: () => {},
  };
}
```

- [ ] **Step 2: Commit**

```bash
git add src/games/paperboy/attract.ts
git commit -m "feat(paperboy): add scripted attract loop"
```

---

### Task 8: Create tests

**Files:**
- Create: `tests/games/paperboy/index.test.ts`

- [ ] **Step 1: Write the test file**

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { GameHost as IGameHost, Services, InputFrame } from '../../../src/runtime/GameModule.js';
import paperboy from '../../../src/games/paperboy/index.js';
import type { PaperboyState, GameState } from '../../../src/games/paperboy/entities.js';
import { createPaperboy, MAX_PAPERS, READY_MS } from '../../../src/games/paperboy/entities.js';

function createMockServices(overrides?: Partial<Services>): Services {
  return {
    audio: { play: vi.fn(), ambient: vi.fn() },
    scores: { get: vi.fn(() => []), qualifies: vi.fn(() => false), submit: vi.fn() },
    exit: vi.fn(),
    vibrate: vi.fn(),
    ...overrides,
  };
}

function createMockHost(): IGameHost {
  const canvas = {
    width: 640, height: 480,
    getContext: () => null,
  } as unknown as HTMLCanvasElement;
  return { canvas, width: 640, height: 480 };
}

function emptyInput(): InputFrame {
  return { axis: { x: 0, y: 0 }, pressed: new Set(), held: new Set() };
}

describe('Paperboy GameModule', () => {
  it('has correct meta', () => {
    expect(paperboy.meta.id).toBe('paperboy');
    expect(paperboy.meta.title).toBe('PAPERBOY');
  });

  it('mount returns a GameInstance', () => {
    const host = createMockHost();
    const services = createMockServices();
    const inst = paperboy.mount(host, services);
    expect(inst).toBeDefined();
    expect(typeof inst.tick).toBe('function');
    expect(typeof inst.render).toBe('function');
    inst.teardown();
  });

  it('plays start-game sfx on mount', () => {
    const play = vi.fn();
    const services = createMockServices({ audio: { play, ambient: vi.fn() } });
    const inst = paperboy.mount(createMockHost(), services);
    expect(play).toHaveBeenCalledWith('start-game');
    inst!.teardown();
  });

  it('ticks through ready phase to playing', () => {
    const host = createMockHost();
    const services = createMockServices();
    const inst = paperboy.mount(host, services);
    const ctx = host.canvas.getContext('2d');

    // Tick through ready phase
    inst!.tick(READY_MS + 100, emptyInput());
    // Should be playing now — tick won't crash
    inst!.tick(16, emptyInput());

    inst!.teardown();
  });

  it('pauses and resumes', () => {
    const host = createMockHost();
    const services = createMockServices();
    const inst = paperboy.mount(host, services);

    inst!.pause();
    inst!.tick(READY_MS + 100, emptyInput()); // should not advance while paused

    inst!.resume();
    inst!.tick(16, emptyInput());

    inst!.teardown();
  });
});

describe('PaperboyState', () => {
  it('creates with full papers and alive', () => {
    const pb = createPaperboy();
    expect(pb.papers).toBe(MAX_PAPERS);
    expect(pb.alive).toBe(true);
    expect(pb.speed).toBe(1);
  });
});
```

- [ ] **Step 2: Run tests to verify they pass**

```bash
npx vitest run tests/games/paperboy/index.test.ts
```

Expected: All tests pass.

- [ ] **Step 3: Fix any issues and commit**

```bash
git add tests/games/paperboy/index.test.ts
git commit -m "test(paperboy): add game instance tests"
```

---

### Task 9: Integrate — App.ts, thumbnails, cabinet unlock

**Files:**
- Modify: `src/shell/App.ts`
- Modify: `src/shell/cabinet/thumbnails.ts`

- [ ] **Step 1: Import paperboy in App.ts**

In `src/shell/App.ts`, add the import:

```typescript
import paperboy from '../games/paperboy/index.js';
```

Add to `GAMES` record:

```typescript
const GAMES: Record<string, GameModule> = {
  breakout,
  tetris,
  pong,
  snake,
  invaders,
  pacman,
  donkeykong,
  paperboy,
};
```

Change the cabinet spec from locked to unlocked:

```typescript
  { id: 'paperboy',    title: 'PAPERBOY',    locked: false },
```

- [ ] **Step 2: Add thumbnail drawer**

In `src/shell/cabinet/thumbnails.ts`, add to the `THUMBNAILS` record:

```typescript
  paperboy: (ctx, w, h) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    // Street
    ctx.fillStyle = '#555';
    ctx.fillRect(0, h * 0.3, w, h * 0.6);
    // Yellow center line
    ctx.fillStyle = '#ffe600';
    ctx.fillRect(w / 2 - 1, h * 0.3, 2, h * 0.6);
    // Sky
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.3);
    skyGrad.addColorStop(0, '#4a90d9');
    skyGrad.addColorStop(1, '#87CEEB');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h * 0.3);
    // Houses left
    ctx.fillStyle = '#2980b9';
    ctx.fillRect(w * 0.08, h * 0.2, w * 0.2, h * 0.16);
    ctx.fillStyle = '#5d3a1a';
    ctx.beginPath();
    ctx.moveTo(w * 0.06, h * 0.2);
    ctx.lineTo(w * 0.18, h * 0.1);
    ctx.lineTo(w * 0.3, h * 0.2);
    ctx.fill();
    // House right
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(w * 0.68, h * 0.15, w * 0.2, h * 0.16);
    ctx.fillStyle = '#5d3a1a';
    ctx.beginPath();
    ctx.moveTo(w * 0.65, h * 0.15);
    ctx.lineTo(w * 0.78, h * 0.06);
    ctx.lineTo(w * 0.9, h * 0.15);
    ctx.fill();
    // Green mailbox left
    ctx.fillStyle = '#50fa7b';
    ctx.fillRect(w * 0.22, h * 0.32, w * 0.06, h * 0.04);
    // Red mailbox right
    ctx.fillStyle = '#ff5555';
    ctx.fillRect(w * 0.70, h * 0.28, w * 0.06, h * 0.04);
    // Paperboy (small red/blue figure)
    ctx.fillStyle = '#0000cc';
    ctx.fillRect(w * 0.45, h * 0.68, 6, 5);
    ctx.fillStyle = '#cc0000';
    ctx.fillRect(w * 0.44, h * 0.64, 8, 5);
  },
```

- [ ] **Step 3: Commit**

```bash
git add src/shell/App.ts src/shell/cabinet/thumbnails.ts
git commit -m "feat(paperboy): integrate into cabinet platform (unlock + thumbnail + GAMES map)"
```

---

### Task 10: Final verification

**Files:**
- All paperboy files

- [ ] **Step 1: Run full test suite**

```bash
npx vitest run
```

Expected: All existing tests + new paperboy tests pass.

- [ ] **Step 2: Start dev server and verify in browser**

```bash
npx vite --host 0.0.0.0
```

Check that:
- Paperboy cabinet appears on the carousel floor
- Thumbnail renders correctly
- Attract mode plays when focused
- Game launches when activated (Enter/click)
- Controls work (up/down speed, left/right steer, A/B throw)
- Houses scroll past, papers arc, scoring works
- Obstacles appear and cause death
- Pause/resume with Start
- Exit back to floor works

- [ ] **Step 3: Fix any issues found during manual testing**

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "feat(paperboy): final polish and integration fixes"
```

---
