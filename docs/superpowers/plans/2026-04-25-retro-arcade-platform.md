# Retro Arcade Platform v1 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a web-based 80s-neon retro arcade platform that opens to a carousel of pixel-art cabinets, with Breakout fully playable as the reference game and a `GameModule` contract that future games will plug into.

**Architecture:** Single-page Vite + TypeScript app. Shell uses HTML/CSS for cabinet layout and Canvas2D for cabinet screens, transitions, and game rendering. Each game is an ES module that default-exports a `GameModule` (mount/tick/render/teardown). Input is normalized from keyboard + Web Gamepad API into an `InputFrame` polled once per RAF tick. WebAudio synth provides chiptune SFX. localStorage stores per-game high scores.

**Tech Stack:** TypeScript 5, Vite 5, Vitest 1, Canvas2D, Web Gamepad API, WebAudio, localStorage. No runtime dependencies.

**Spec:** [docs/superpowers/specs/2026-04-25-retro-arcade-platform-design.md](../specs/2026-04-25-retro-arcade-platform-design.md)

---

## File Structure

Files this plan creates, grouped by responsibility:

**Project root**
- `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `.gitignore` (extend existing)

**`src/main.ts`** — entry; creates and starts `App`.

**`src/styles/`** — global tokens.
- `tokens.css` — neon palette CSS variables, scanline overlay, font import.
- `global.css` — body reset, full-bleed dark background.

**`src/input/`** — keyboard + gamepad → `InputFrame`.
- `InputManager.ts` — event listeners, gamepad polling, `poll()` returns `InputFrame`.
- `bindings.ts` — keyboard ↔ `Action` map, gamepad button-index ↔ `Action` map, default deadzone.

**`src/runtime/`** — game contract + host.
- `GameModule.ts` — `GameModule`, `GameInstance`, `GameMeta`, `Services`, `InputFrame`, `Action`, `SfxName`, `AmbientName`, `ScoreEntry`, `GameHost`, `AttractHandle`.
- `GameHost.ts` — wraps a host canvas + RAF loop while a game is mounted; routes input to `instance.tick`; catches `tick`/`render` throws.
- `Services.ts` — concrete `Services` implementation bound to shell singletons.

**`src/audio/ChiptuneAudio.ts`** — WebAudio synth; `play(sfx)`, `ambient(name, on)`, suspended until first gesture.

**`src/persistence/HighScores.ts`** — localStorage-backed top-10 per gameId; `get`, `qualifies`, `submit`; in-memory fallback.

**`src/shell/`** — the arcade-floor UI.
- `App.ts` — root state machine (`FLOOR | TRANSITION_IN | PLAYING | TRANSITION_OUT | HIGHSCORE_ENTRY`); owns the RAF loop.
- `carousel/Carousel.ts` — focused-index logic, scroll animation, keyboard repeat handling.
- `carousel/carousel.css`
- `cabinet/Cabinet.ts` — pixel-art cabinet renderer; mount, attract-tick, lock state.
- `cabinet/cabinet.css`
- `cabinet/thumbnails.ts` — static thumbnail draw functions per gameId.
- `transitions/CrtPowerOn.ts` — FLOOR → PLAYING animation; `play(): Promise<void>`.
- `transitions/ScanlineWipe.ts` — PLAYING → FLOOR animation; `play(): Promise<void>`.
- `highscore-entry/InitialsEntry.ts` — letter-scroller initials editor.

**`src/games/breakout/`** — the v1 reference game.
- `index.ts` — default-exports `GameModule`.
- `entities.ts` — paddle, ball, brick types (data only).
- `physics.ts` — pure collision/reflection functions (testable).
- `level.ts` — brick grid factory, full-clear detection (testable).
- `particles.ts` — spark emitter.
- `attract.ts` — `AttractHandle` factory with deterministic AI paddle.

**Tests** mirror source under `tests/`:
- `tests/input/InputManager.test.ts`
- `tests/persistence/HighScores.test.ts`
- `tests/runtime/GameHost.test.ts`
- `tests/games/breakout/physics.test.ts`
- `tests/games/breakout/level.test.ts`

---

## Conventions

- **Test runner:** Vitest. Run a single file with `npx vitest run tests/path/to/file.test.ts`. Run all tests with `npx vitest run`.
- **Dev server:** `npm run dev` (Vite). Open the printed URL.
- **Type-check:** `npx tsc --noEmit`.
- **Commits:** one per task at minimum; the plan calls out commit points explicitly. Use Conventional Commits (`feat:`, `test:`, `refactor:`, `chore:`).
- **Style:** no runtime dependencies; `strict: true` TS; no `any` except where commented and unavoidable.

---

## Task 1 — Project scaffolding

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `src/main.ts`, `src/styles/global.css`, `src/styles/tokens.css`
- Modify: `.gitignore` (already exists; verify `node_modules/` and `dist/` are listed)

- [ ] **Step 1 — Create `package.json`**

```json
{
  "name": "retro-arcade-platform",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit"
  },
  "devDependencies": {
    "typescript": "^5.5.4",
    "vite": "^5.4.0",
    "vitest": "^1.6.0",
    "@types/node": "^20.14.0",
    "jsdom": "^24.0.0"
  }
}
```

- [ ] **Step 2 — Install**

Run: `npm install`
Expected: `node_modules/` populated, no errors.

- [ ] **Step 3 — Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "exactOptionalPropertyTypes": true,
    "isolatedModules": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "resolveJsonModule": true,
    "types": ["vite/client"]
  },
  "include": ["src", "tests"]
}
```

- [ ] **Step 4 — Create `vite.config.ts`**

```ts
import { defineConfig } from 'vite';

export default defineConfig({
  server: { port: 5173, open: false },
  build: { target: 'es2022' },
});
```

- [ ] **Step 5 — Create `vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: false,
    include: ['tests/**/*.test.ts'],
  },
});
```

- [ ] **Step 6 — Create `index.html`**

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Retro Arcade</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap" />
    <link rel="stylesheet" href="/src/styles/tokens.css" />
    <link rel="stylesheet" href="/src/styles/global.css" />
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

- [ ] **Step 7 — Create `src/styles/tokens.css`**

```css
:root {
  --neon-magenta: #ff2bd6;
  --neon-cyan: #00f0ff;
  --neon-yellow: #ffe600;
  --neon-green: #50fa7b;
  --bg-deep: #0a0118;
  --bg-mid: #1a0033;
  --bg-cabinet: #2a0a4a;

  --font-pixel: 'Press Start 2P', 'Courier New', monospace;

  --glow-magenta: 0 0 6px var(--neon-magenta), 0 0 14px var(--neon-magenta);
  --glow-cyan: 0 0 6px var(--neon-cyan), 0 0 14px var(--neon-cyan);
  --glow-yellow: 0 0 6px var(--neon-yellow), 0 0 14px var(--neon-yellow);
}

.scanlines {
  position: relative;
}
.scanlines::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: repeating-linear-gradient(
    0deg,
    rgba(0, 0, 0, 0.22) 0,
    rgba(0, 0, 0, 0.22) 1px,
    transparent 1px,
    transparent 3px
  );
  z-index: 1;
}
```

- [ ] **Step 8 — Create `src/styles/global.css`**

```css
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; height: 100%; }
body {
  background:
    radial-gradient(ellipse at 50% 20%, var(--bg-mid) 0%, var(--bg-deep) 70%, #000 100%);
  color: #fff;
  font-family: var(--font-pixel);
  overflow: hidden;
  user-select: none;
  -webkit-font-smoothing: antialiased;
}
#app { width: 100vw; height: 100vh; position: relative; overflow: hidden; }
canvas { image-rendering: pixelated; image-rendering: crisp-edges; }
```

- [ ] **Step 9 — Create `src/main.ts`**

```ts
const root = document.getElementById('app');
if (!root) throw new Error('#app missing in index.html');
root.innerHTML = `
  <div class="scanlines" style="
    width:100%; height:100%;
    display:flex; align-items:center; justify-content:center;
    color:var(--neon-magenta); text-shadow:var(--glow-magenta);
    letter-spacing:3px; font-size:16px;
  ">▌ INSERT COIN ▌</div>
`;
```

- [ ] **Step 10 — Verify dev server boots**

Run: `npm run dev`
Expected: Vite prints a localhost URL. Opening it shows a black background with magenta glowing "▌ INSERT COIN ▌" text and visible scanlines. Stop the server (Ctrl+C).

- [ ] **Step 11 — Verify type-check + tests pass**

Run: `npx tsc --noEmit`
Expected: no output, exit 0.
Run: `npx vitest run`
Expected: "No test files found" (acceptable), exit 0.

- [ ] **Step 12 — Commit**

```bash
git add package.json package-lock.json tsconfig.json vite.config.ts vitest.config.ts index.html src/
git commit -m "chore: scaffold Vite + TS + Vitest project with neon style tokens"
```

---

## Task 2 — Runtime contract types

**Files:**
- Create: `src/runtime/GameModule.ts`

This task only defines the contract. No tests yet — we test behavior, not type definitions.

- [ ] **Step 1 — Create `src/runtime/GameModule.ts`**

```ts
export type Action =
  | 'left' | 'right' | 'up' | 'down'
  | 'a' | 'b' | 'start' | 'select';

export interface InputFrame {
  axis: { x: number; y: number };
  pressed: ReadonlySet<Action>;
  held: ReadonlySet<Action>;
}

export type SfxName =
  | 'nav-blip'
  | 'nav-deny'
  | 'start-game'
  | 'paddle-bounce'
  | 'wall-bounce'
  | 'brick-break'
  | 'life-lost'
  | 'gameover'
  | 'highscore';

export type AmbientName = 'floor-hum';

export interface GameMeta {
  id: string;
  title: string;
  paletteHint?: string[];
}

export interface ScoreEntry {
  score: number;
  initials: string;
  at: number;
}

export interface GameHost {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

export interface Services {
  audio: {
    play(sfx: SfxName): void;
    ambient(name: AmbientName, on: boolean): void;
  };
  scores: {
    get(): ScoreEntry[];
    qualifies(score: number): boolean;
    submit(score: number, initials: string): void;
  };
  exit(reason: 'quit' | 'gameover', finalScore?: number): void;
  vibrate?(pattern: number[]): void;
}

export interface GameInstance {
  tick(dtMs: number, input: InputFrame): void;
  render(ctx: CanvasRenderingContext2D): void;
  pause(): void;
  resume(): void;
  teardown(): void;
}

export interface AttractHandle {
  tick(dtMs: number): void;
  render(ctx: CanvasRenderingContext2D): void;
  teardown(): void;
}

export interface GameModule {
  meta: GameMeta;
  mount(host: GameHost, services: Services): GameInstance;
  attract?(canvas: HTMLCanvasElement): AttractHandle;
}
```

- [ ] **Step 2 — Verify type-check passes**

Run: `npx tsc --noEmit`
Expected: exit 0.

- [ ] **Step 3 — Commit**

```bash
git add src/runtime/GameModule.ts
git commit -m "feat(runtime): define GameModule contract"
```

---

## Task 3 — InputManager

**Files:**
- Create: `src/input/bindings.ts`, `src/input/InputManager.ts`
- Test: `tests/input/InputManager.test.ts`

- [ ] **Step 1 — Create `src/input/bindings.ts`**

```ts
import type { Action } from '../runtime/GameModule.js';

export const KEYBOARD_MAP: Record<string, Action> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'up',
  KeyS: 'down',
  Space: 'a',
  KeyZ: 'a',
  KeyX: 'b',
  Enter: 'start',
  ShiftLeft: 'select',
  ShiftRight: 'select',
};

// Standard gamepad mapping (per W3C Gamepad spec)
export const GAMEPAD_BUTTON_MAP: Record<number, Action> = {
  0: 'a',     // bottom face button
  1: 'b',     // right face button
  8: 'select',
  9: 'start',
  12: 'up',
  13: 'down',
  14: 'left',
  15: 'right',
};

export const STICK_DEADZONE = 0.15;
```

- [ ] **Step 2 — Write the failing tests**

Create `tests/input/InputManager.test.ts`:

```ts
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { InputManager } from '../../src/input/InputManager.js';

function dispatchKey(type: 'keydown' | 'keyup', code: string) {
  window.dispatchEvent(new KeyboardEvent(type, { code }));
}

function gamepad(opts: {
  buttons?: number[];           // indexes pressed
  axes?: [number, number, number?, number?];
}): Gamepad {
  const buttons = Array.from({ length: 16 }, (_, i) => ({
    pressed: opts.buttons?.includes(i) ?? false,
    touched: opts.buttons?.includes(i) ?? false,
    value: opts.buttons?.includes(i) ? 1 : 0,
  })) as unknown as readonly GamepadButton[];
  return {
    id: 'test',
    index: 0,
    connected: true,
    mapping: 'standard',
    timestamp: 0,
    axes: (opts.axes ?? [0, 0, 0, 0]) as readonly number[],
    buttons,
    vibrationActuator: null,
    hapticActuators: [],
  } as unknown as Gamepad;
}

describe('InputManager', () => {
  let im: InputManager;

  beforeEach(() => {
    im = new InputManager();
    im.attach();
  });

  afterEach(() => {
    im.detach();
  });

  it('produces zeroed frame initially', () => {
    const f = im.poll();
    expect(f.axis).toEqual({ x: 0, y: 0 });
    expect(f.pressed.size).toBe(0);
    expect(f.held.size).toBe(0);
  });

  it('registers a held action when key is down', () => {
    dispatchKey('keydown', 'ArrowLeft');
    const f = im.poll();
    expect(f.held.has('left')).toBe(true);
    expect(f.axis.x).toBe(-1);
  });

  it('reports pressed exactly once on edge', () => {
    dispatchKey('keydown', 'Space');
    const f1 = im.poll();
    expect(f1.pressed.has('a')).toBe(true);
    expect(f1.held.has('a')).toBe(true);
    const f2 = im.poll();
    expect(f2.pressed.has('a')).toBe(false);
    expect(f2.held.has('a')).toBe(true);
  });

  it('clears held when key is released', () => {
    dispatchKey('keydown', 'ArrowRight');
    im.poll();
    dispatchKey('keyup', 'ArrowRight');
    const f = im.poll();
    expect(f.held.has('right')).toBe(false);
    expect(f.axis.x).toBe(0);
  });

  it('reads gamepad button presses with edge semantics', () => {
    vi.stubGlobal('navigator', {
      getGamepads: () => [gamepad({ buttons: [9] })],
    });
    const f1 = im.poll();
    expect(f1.pressed.has('start')).toBe(true);
    expect(f1.held.has('start')).toBe(true);
    const f2 = im.poll();
    expect(f2.pressed.has('start')).toBe(false);
    expect(f2.held.has('start')).toBe(true);
    vi.unstubAllGlobals();
  });

  it('reads analog stick axis with deadzone applied', () => {
    vi.stubGlobal('navigator', {
      getGamepads: () => [gamepad({ axes: [0.05, 0] })],
    });
    let f = im.poll();
    expect(f.axis.x).toBe(0); // inside deadzone
    vi.unstubAllGlobals();
    vi.stubGlobal('navigator', {
      getGamepads: () => [gamepad({ axes: [0.5, -0.8] })],
    });
    f = im.poll();
    expect(f.axis.x).toBeCloseTo(0.5, 5);
    expect(f.axis.y).toBeCloseTo(-0.8, 5);
    vi.unstubAllGlobals();
  });

  it('keyboard d-pad takes precedence when stick inside deadzone', () => {
    vi.stubGlobal('navigator', {
      getGamepads: () => [gamepad({ axes: [0.05, 0] })],
    });
    dispatchKey('keydown', 'ArrowLeft');
    const f = im.poll();
    expect(f.axis.x).toBe(-1);
    vi.unstubAllGlobals();
  });
});
```

- [ ] **Step 3 — Run the failing tests**

Run: `npx vitest run tests/input/InputManager.test.ts`
Expected: FAIL — `Cannot find module '../../src/input/InputManager.js'`.

- [ ] **Step 4 — Implement `src/input/InputManager.ts`**

```ts
import type { Action, InputFrame } from '../runtime/GameModule.js';
import { KEYBOARD_MAP, GAMEPAD_BUTTON_MAP, STICK_DEADZONE } from './bindings.js';

export class InputManager {
  private heldKeys = new Set<string>();
  private prevHeld = new Set<Action>();
  private attached = false;

  private onKeyDown = (e: KeyboardEvent): void => {
    if (KEYBOARD_MAP[e.code]) this.heldKeys.add(e.code);
  };
  private onKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  attach(): void {
    if (this.attached) return;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.attached = true;
  }

  detach(): void {
    if (!this.attached) return;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.attached = false;
  }

  poll(): InputFrame {
    const held = new Set<Action>();
    let axisX = 0;
    let axisY = 0;

    // keyboard contribution
    for (const code of this.heldKeys) {
      const action = KEYBOARD_MAP[code];
      if (action) held.add(action);
    }
    if (held.has('left')) axisX -= 1;
    if (held.has('right')) axisX += 1;
    if (held.has('up')) axisY -= 1;
    if (held.has('down')) axisY += 1;

    // gamepad contribution
    const pads = (typeof navigator !== 'undefined' && navigator.getGamepads)
      ? navigator.getGamepads()
      : [];
    const pad = pads[0] ?? null;
    if (pad) {
      for (let i = 0; i < pad.buttons.length; i++) {
        if (pad.buttons[i]?.pressed) {
          const action = GAMEPAD_BUTTON_MAP[i];
          if (action) held.add(action);
        }
      }
      const stickX = pad.axes[0] ?? 0;
      const stickY = pad.axes[1] ?? 0;
      if (Math.abs(stickX) >= STICK_DEADZONE && axisX === 0) axisX = stickX;
      if (Math.abs(stickY) >= STICK_DEADZONE && axisY === 0) axisY = stickY;
    }

    axisX = Math.max(-1, Math.min(1, axisX));
    axisY = Math.max(-1, Math.min(1, axisY));

    // edge-trigger pressed: in held now, not in prevHeld
    const pressed = new Set<Action>();
    for (const a of held) {
      if (!this.prevHeld.has(a)) pressed.add(a);
    }
    this.prevHeld = held;

    return { axis: { x: axisX, y: axisY }, pressed, held };
  }
}
```

- [ ] **Step 5 — Run tests until they pass**

Run: `npx vitest run tests/input/InputManager.test.ts`
Expected: all 7 tests PASS.

- [ ] **Step 6 — Commit**

```bash
git add src/input/ tests/input/
git commit -m "feat(input): keyboard + gamepad InputManager with edge-triggered actions"
```

---

## Task 4 — Cabinet renderer (static)

**Files:**
- Create: `src/shell/cabinet/cabinet.css`, `src/shell/cabinet/Cabinet.ts`, `src/shell/cabinet/thumbnails.ts`

We bring up a single static cabinet on screen to lock down the visual style before we add the carousel.

- [ ] **Step 1 — Create `src/shell/cabinet/cabinet.css`**

```css
.cabinet {
  width: 180px;
  height: 280px;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 14px 10px 0 10px;
  background: linear-gradient(180deg, var(--bg-mid) 0%, var(--bg-cabinet) 100%);
  border: 2px solid var(--neon-magenta);
  border-radius: 6px;
  box-shadow: var(--glow-magenta), inset 0 0 14px rgba(0, 240, 255, 0.18);
  font-family: var(--font-pixel);
  transition: transform 220ms ease-out, opacity 220ms ease-out, box-shadow 220ms ease-out;
}

.cabinet--locked {
  filter: grayscale(0.85) brightness(0.55);
}

.cabinet__marquee {
  font-size: 10px;
  color: var(--neon-yellow);
  text-shadow: var(--glow-yellow);
  letter-spacing: 2px;
  margin-bottom: 8px;
  text-align: center;
}

.cabinet__screen {
  width: 140px;
  height: 110px;
  background: #000;
  border: 2px solid var(--neon-cyan);
  box-shadow: inset 0 0 10px rgba(0, 240, 255, 0.4);
  display: block;
}

.cabinet__joystick {
  width: 14px;
  height: 14px;
  background: radial-gradient(circle at 30% 30%, #888, #222);
  border-radius: 50%;
  margin-top: 18px;
}

.cabinet__buttons {
  display: flex;
  gap: 6px;
  margin-top: 10px;
}
.cabinet__buttons div {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}
.cabinet__buttons div:nth-child(1) { background: var(--neon-magenta); box-shadow: var(--glow-magenta); }
.cabinet__buttons div:nth-child(2) { background: var(--neon-cyan); box-shadow: var(--glow-cyan); }

.cabinet__coinslot {
  width: 36px;
  height: 6px;
  background: #111;
  border: 1px solid #444;
  margin-top: 12px;
}

.cabinet__lock-banner {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%) rotate(-12deg);
  background: var(--neon-yellow);
  color: #000;
  padding: 4px 10px;
  font-size: 8px;
  letter-spacing: 2px;
  box-shadow: 0 0 8px rgba(255, 230, 0, 0.6);
}
```

- [ ] **Step 2 — Create `src/shell/cabinet/thumbnails.ts`**

```ts
export type ThumbnailDrawer = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

export const THUMBNAILS: Record<string, ThumbnailDrawer> = {
  breakout: (ctx, w, h) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    const colors = ['#ff2bd6', '#ff2bd6', '#ffe600', '#ffe600', '#00f0ff', '#00f0ff'];
    const cols = 8;
    const brickW = (w - 8) / cols;
    const brickH = 6;
    for (let r = 0; r < colors.length; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = colors[r] ?? '#fff';
        ctx.fillRect(4 + c * brickW, 8 + r * (brickH + 2), brickW - 2, brickH);
      }
    }
    ctx.fillStyle = '#50fa7b';
    ctx.fillRect(w / 2 - 16, h - 12, 32, 4);
    ctx.fillStyle = '#fff';
    ctx.fillRect(w / 2 - 2, h / 2, 4, 4);
  },
  snake: (ctx, w, h) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#50fa7b';
    for (let i = 0; i < 5; i++) ctx.fillRect(20 + i * 8, h / 2, 6, 6);
    ctx.fillStyle = '#ff2bd6';
    ctx.fillRect(w - 24, h / 2 - 16, 6, 6);
  },
  pong: (ctx, w, h) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#00f0ff';
    ctx.fillRect(8, h / 2 - 14, 4, 28);
    ctx.fillStyle = '#ff2bd6';
    ctx.fillRect(w - 12, h / 2 - 14, 4, 28);
    ctx.fillStyle = '#fff';
    ctx.fillRect(w / 2 - 2, h / 2 - 2, 4, 4);
  },
  tetris: (ctx, w, h) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    const palette = ['#00f0ff', '#ff2bd6', '#ffe600', '#50fa7b'];
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = palette[i % palette.length] ?? '#fff';
      ctx.fillRect(20 + (i % 3) * 14, 30 + Math.floor(i / 3) * 14, 12, 12);
    }
  },
  invaders: (ctx, w, h) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ff2bd6';
    for (let r = 0; r < 2; r++)
      for (let c = 0; c < 5; c++)
        ctx.fillRect(14 + c * 18, 12 + r * 12, 12, 8);
    ctx.fillStyle = '#50fa7b';
    ctx.fillRect(w / 2 - 6, h - 14, 12, 6);
  },
};

export function drawThumbnail(ctx: CanvasRenderingContext2D, gameId: string, w: number, h: number): void {
  const drawer = THUMBNAILS[gameId];
  if (drawer) {
    drawer(ctx, w, h);
  } else {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#444';
    ctx.font = '10px monospace';
    ctx.fillText('?', w / 2 - 3, h / 2 + 4);
  }
}
```

- [ ] **Step 3 — Create `src/shell/cabinet/Cabinet.ts`**

```ts
import './cabinet.css';
import { drawThumbnail } from './thumbnails.js';
import type { AttractHandle } from '../../runtime/GameModule.js';

export interface CabinetSpec {
  id: string;
  title: string;
  locked: boolean;
}

export class Cabinet {
  readonly el: HTMLDivElement;
  readonly screenCanvas: HTMLCanvasElement;
  private screenCtx: CanvasRenderingContext2D;
  private spec: CabinetSpec;
  private attract: AttractHandle | null = null;
  private lastTickAt: number | null = null;

  constructor(spec: CabinetSpec) {
    this.spec = spec;
    this.el = document.createElement('div');
    this.el.className = 'cabinet' + (spec.locked ? ' cabinet--locked' : '');

    const marquee = document.createElement('div');
    marquee.className = 'cabinet__marquee';
    marquee.textContent = `★ ${spec.title} ★`;
    this.el.appendChild(marquee);

    this.screenCanvas = document.createElement('canvas');
    this.screenCanvas.className = 'cabinet__screen';
    this.screenCanvas.width = 140;
    this.screenCanvas.height = 110;
    const ctx = this.screenCanvas.getContext('2d');
    if (!ctx) throw new Error('cabinet screen 2d context unavailable');
    this.screenCtx = ctx;
    this.el.appendChild(this.screenCanvas);

    const joystick = document.createElement('div');
    joystick.className = 'cabinet__joystick';
    this.el.appendChild(joystick);

    const buttons = document.createElement('div');
    buttons.className = 'cabinet__buttons';
    buttons.innerHTML = '<div></div><div></div>';
    this.el.appendChild(buttons);

    const coin = document.createElement('div');
    coin.className = 'cabinet__coinslot';
    this.el.appendChild(coin);

    if (spec.locked) {
      const banner = document.createElement('div');
      banner.className = 'cabinet__lock-banner';
      banner.textContent = 'COMING SOON';
      this.el.appendChild(banner);
    }

    this.drawStaticThumbnail();
  }

  private drawStaticThumbnail(): void {
    drawThumbnail(this.screenCtx, this.spec.id, this.screenCanvas.width, this.screenCanvas.height);
  }

  setAttract(handle: AttractHandle | null): void {
    if (this.attract) {
      this.attract.teardown();
      this.attract = null;
    }
    this.attract = handle;
    this.lastTickAt = null;
    if (!handle) this.drawStaticThumbnail();
  }

  tickAttract(now: number): void {
    if (!this.attract) return;
    const dt = this.lastTickAt == null ? 16 : now - this.lastTickAt;
    this.lastTickAt = now;
    this.attract.tick(dt);
    this.attract.render(this.screenCtx);
  }
}
```

- [ ] **Step 4 — Mount one cabinet from `main.ts`**

Replace `src/main.ts`:

```ts
import { Cabinet } from './shell/cabinet/Cabinet.js';

const root = document.getElementById('app');
if (!root) throw new Error('#app missing in index.html');

const wrap = document.createElement('div');
wrap.style.cssText = `
  width:100%; height:100%;
  display:flex; align-items:center; justify-content:center;
`;
const cabinet = new Cabinet({ id: 'breakout', title: 'BREAKOUT', locked: false });
wrap.appendChild(cabinet.el);
root.appendChild(wrap);
```

- [ ] **Step 5 — Verify in browser**

Run: `npm run dev`
Expected: One pixel-art cabinet centered on screen, marquee "★ BREAKOUT ★" in yellow neon, screen shows colored brick layout with paddle and ball. Stop server.

- [ ] **Step 6 — Type-check + commit**

Run: `npx tsc --noEmit`
Expected: exit 0.

```bash
git add src/shell/cabinet/ src/main.ts
git commit -m "feat(shell): pixel-art Cabinet renderer with thumbnail support"
```

---

## Task 5 — Carousel

**Files:**
- Create: `src/shell/carousel/carousel.css`, `src/shell/carousel/Carousel.ts`
- Modify: `src/main.ts`

- [ ] **Step 1 — Create `src/shell/carousel/carousel.css`**

```css
.carousel {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.carousel__track {
  display: flex;
  align-items: center;
  gap: 40px;
  transition: transform 220ms ease-out;
  will-change: transform;
}

.carousel__slot {
  flex: 0 0 auto;
  transition: transform 220ms ease-out, opacity 220ms ease-out;
  transform-origin: center bottom;
}

.carousel__slot--focused { transform: scale(1.05); opacity: 1; }
.carousel__slot--near    { transform: scale(0.85); opacity: 0.85; }
.carousel__slot--far     { transform: scale(0.7);  opacity: 0.55; }

.carousel__hint {
  position: absolute;
  bottom: 32px;
  left: 50%;
  transform: translateX(-50%);
  color: var(--neon-cyan);
  text-shadow: var(--glow-cyan);
  font-family: var(--font-pixel);
  font-size: 10px;
  letter-spacing: 2px;
}
```

- [ ] **Step 2 — Create `src/shell/carousel/Carousel.ts`**

```ts
import './carousel.css';
import { Cabinet, type CabinetSpec } from '../cabinet/Cabinet.js';
import type { InputFrame } from '../../runtime/GameModule.js';

const REPEAT_INITIAL_MS = 280;
const REPEAT_INTERVAL_MS = 140;
const SLOT_WIDTH = 180 + 40; // cabinet width + gap

export interface CarouselEvents {
  onActivate(spec: CabinetSpec): void;
  onDeny(spec: CabinetSpec): void;
  onFocusChanged(spec: CabinetSpec): void;
}

export class Carousel {
  readonly el: HTMLDivElement;
  private track: HTMLDivElement;
  private _cabinets: Cabinet[];
  private specs: CabinetSpec[];
  private _focusedIndex = 0;
  private holdSince: { dir: -1 | 1; at: number; nextRepeatAt: number } | null = null;

  constructor(specs: CabinetSpec[], private events: CarouselEvents) {
    if (specs.length === 0) throw new Error('carousel needs at least one cabinet');
    this.specs = specs;

    this.el = document.createElement('div');
    this.el.className = 'carousel';

    this.track = document.createElement('div');
    this.track.className = 'carousel__track';
    this.el.appendChild(this.track);

    this._cabinets = specs.map((s) => new Cabinet(s));
    for (const c of this._cabinets) {
      const slot = document.createElement('div');
      slot.className = 'carousel__slot';
      slot.appendChild(c.el);
      this.track.appendChild(slot);
    }

    const hint = document.createElement('div');
    hint.className = 'carousel__hint';
    hint.textContent = '◀  ▶   PRESS START';
    this.el.appendChild(hint);

    this.applyFocusClasses();
    // initial position with no animation
    this.track.style.transition = 'none';
    this.applyTransform();
    requestAnimationFrame(() => {
      this.track.style.transition = '';
    });
  }

  get focusedIndex(): number { return this._focusedIndex; }
  get focusedSpec(): CabinetSpec { return this.specs[this._focusedIndex]!; }
  get focusedCabinet(): Cabinet { return this._cabinets[this._focusedIndex]!; }
  get cabinets(): readonly Cabinet[] { return this._cabinets; }

  handleInput(frame: InputFrame, nowMs: number): void {
    // start press: shift immediately and arm repeat
    if (frame.pressed.has('left')) this.beginShift(-1, nowMs);
    if (frame.pressed.has('right')) this.beginShift(1, nowMs);

    // released
    if (!frame.held.has('left') && !frame.held.has('right')) {
      this.holdSince = null;
    }

    // repeat
    if (this.holdSince) {
      const stillHeld =
        (this.holdSince.dir === -1 && frame.held.has('left')) ||
        (this.holdSince.dir === 1 && frame.held.has('right'));
      if (!stillHeld) {
        this.holdSince = null;
      } else if (nowMs >= this.holdSince.nextRepeatAt) {
        this.shift(this.holdSince.dir);
        this.holdSince.nextRepeatAt = nowMs + REPEAT_INTERVAL_MS;
      }
    }

    if (frame.pressed.has('start')) {
      const spec = this.focusedSpec;
      if (spec.locked) this.events.onDeny(spec);
      else this.events.onActivate(spec);
    }
  }

  private beginShift(dir: -1 | 1, nowMs: number): void {
    this.shift(dir);
    this.holdSince = { dir, at: nowMs, nextRepeatAt: nowMs + REPEAT_INITIAL_MS };
  }

  private shift(dir: -1 | 1): void {
    const n = this.specs.length;
    this._focusedIndex = (this._focusedIndex + dir + n) % n;
    this.applyFocusClasses();
    this.applyTransform();
    this.events.onFocusChanged(this.focusedSpec);
  }

  private applyTransform(): void {
    const containerWidth = this.el.clientWidth || window.innerWidth;
    const offsetToCenter = containerWidth / 2 - SLOT_WIDTH / 2 - this._focusedIndex * SLOT_WIDTH;
    this.track.style.transform = `translateX(${offsetToCenter}px)`;
  }

  private applyFocusClasses(): void {
    for (let i = 0; i < this._cabinets.length; i++) {
      const slot = this.track.children[i] as HTMLElement;
      const dist = Math.abs(i - this._focusedIndex);
      slot.className = 'carousel__slot ' + (
        dist === 0 ? 'carousel__slot--focused' :
        dist === 1 ? 'carousel__slot--near' :
                     'carousel__slot--far'
      );
    }
  }

  observeResize(): () => void {
    const onResize = () => this.applyTransform();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }
}
```

- [ ] **Step 3 — Wire into `src/main.ts`**

Replace `src/main.ts`:

```ts
import { Carousel } from './shell/carousel/Carousel.js';
import { InputManager } from './input/InputManager.js';
import type { CabinetSpec } from './shell/cabinet/Cabinet.js';

const SPECS: CabinetSpec[] = [
  { id: 'snake',     title: 'SNAKE',     locked: true  },
  { id: 'pong',      title: 'PONG',      locked: true  },
  { id: 'breakout',  title: 'BREAKOUT',  locked: false },
  { id: 'tetris',    title: 'TETRIS',    locked: true  },
  { id: 'invaders',  title: 'INVADERS',  locked: true  },
];

const root = document.getElementById('app');
if (!root) throw new Error('#app missing');

const carousel = new Carousel(SPECS, {
  onActivate: (spec) => console.log('ACTIVATE', spec.id),
  onDeny:     (spec) => console.log('DENIED',   spec.id),
  onFocusChanged: (spec) => console.log('FOCUS', spec.id),
});
root.appendChild(carousel.el);
carousel.observeResize();

const input = new InputManager();
input.attach();

function loop(now: number): void {
  const frame = input.poll();
  carousel.handleInput(frame, now);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
```

- [ ] **Step 4 — Verify in browser**

Run: `npm run dev`
Expected: Five cabinets visible. Center one (Breakout) is full-size, neighbors smaller and dimmer, far ones smaller still. Pressing ← / → scrolls focus, animates smoothly, wraps at ends. Holding the key auto-repeats after a short delay. Pressing Enter on Breakout logs `ACTIVATE breakout`; Enter on a locked one logs `DENIED <id>`. Stop server.

- [ ] **Step 5 — Commit**

```bash
git add src/shell/carousel/ src/main.ts
git commit -m "feat(shell): focus-tracking arcade-floor carousel with keyboard repeat"
```

---

## Task 6 — Transitions

**Files:**
- Create: `src/shell/transitions/CrtPowerOn.ts`, `src/shell/transitions/ScanlineWipe.ts`

These are thin classes whose `.play()` returns a Promise that resolves when the animation completes.

- [ ] **Step 1 — Create `src/shell/transitions/CrtPowerOn.ts`**

```ts
const DURATION_MS = 600;

export class CrtPowerOn {
  private overlay: HTMLDivElement;

  constructor() {
    this.overlay = document.createElement('div');
    this.overlay.style.cssText = `
      position: fixed; inset: 0; z-index: 9999;
      background: #000;
      pointer-events: none;
      display: none;
    `;
    document.body.appendChild(this.overlay);
  }

  play(): Promise<void> {
    return new Promise((resolve) => {
      const start = performance.now();
      this.overlay.style.display = 'block';
      this.overlay.style.background = '#000';

      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / DURATION_MS);
        // 3 phases: collapse to bright line (0..0.4), hold (0.4..0.55), expand (0.55..1)
        let scaleY: number;
        let lineOpacity: number;
        if (t < 0.4) {
          const k = t / 0.4;
          scaleY = 1 - 0.99 * k;
          lineOpacity = k;
        } else if (t < 0.55) {
          scaleY = 0.01;
          lineOpacity = 1;
        } else {
          const k = (t - 0.55) / 0.45;
          scaleY = 0.01 + 0.99 * k;
          lineOpacity = 1 - k;
        }
        this.overlay.style.background = `
          radial-gradient(
            ellipse 100% ${Math.max(0.01, scaleY) * 100}% at 50% 50%,
            rgba(255, 255, 255, ${lineOpacity}) 0%,
            rgba(255, 43, 214, ${lineOpacity * 0.4}) 30%,
            #000 60%
          ),
          #000`;
        if (t < 1) requestAnimationFrame(tick);
        else { this.overlay.style.display = 'none'; resolve(); }
      };
      requestAnimationFrame(tick);
    });
  }
}
```

- [ ] **Step 2 — Create `src/shell/transitions/ScanlineWipe.ts`**

```ts
const DURATION_MS = 400;

export class ScanlineWipe {
  private overlay: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor() {
    this.overlay = document.createElement('canvas');
    this.overlay.style.cssText = `
      position: fixed; inset: 0; z-index: 9999;
      pointer-events: none;
      display: none;
    `;
    document.body.appendChild(this.overlay);
    const ctx = this.overlay.getContext('2d');
    if (!ctx) throw new Error('ScanlineWipe: 2d ctx unavailable');
    this.ctx = ctx;
  }

  play(): Promise<void> {
    this.overlay.width = window.innerWidth;
    this.overlay.height = window.innerHeight;
    return new Promise((resolve) => {
      const start = performance.now();
      this.overlay.style.display = 'block';
      const w = this.overlay.width;
      const h = this.overlay.height;

      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / DURATION_MS);
        this.ctx.clearRect(0, 0, w, h);

        // covered region grows top-to-bottom
        const covered = h * t;
        this.ctx.fillStyle = '#0a0118';
        this.ctx.fillRect(0, 0, w, covered);

        // scanlines
        this.ctx.fillStyle = 'rgba(255, 43, 214, 0.55)';
        for (let y = 0; y < covered; y += 3) {
          this.ctx.fillRect(0, y, w, 1);
        }

        // brief noise band right at the leading edge mid-wipe
        if (t > 0.3 && t < 0.7) {
          this.ctx.fillStyle = '#fff';
          for (let i = 0; i < 200; i++) {
            const x = Math.random() * w;
            const y = covered - Math.random() * 14;
            this.ctx.fillRect(x, y, 2, 1);
          }
        }

        if (t < 1) requestAnimationFrame(tick);
        else { this.overlay.style.display = 'none'; resolve(); }
      };
      requestAnimationFrame(tick);
    });
  }
}
```

- [ ] **Step 3 — Smoke-test by wiring into `main.ts` temporarily**

Edit `src/main.ts` to import and trigger transitions on activate:

```ts
import { Carousel } from './shell/carousel/Carousel.js';
import { InputManager } from './input/InputManager.js';
import { CrtPowerOn } from './shell/transitions/CrtPowerOn.js';
import { ScanlineWipe } from './shell/transitions/ScanlineWipe.js';
import type { CabinetSpec } from './shell/cabinet/Cabinet.js';

const SPECS: CabinetSpec[] = [
  { id: 'snake',     title: 'SNAKE',     locked: true  },
  { id: 'pong',      title: 'PONG',      locked: true  },
  { id: 'breakout',  title: 'BREAKOUT',  locked: false },
  { id: 'tetris',    title: 'TETRIS',    locked: true  },
  { id: 'invaders',  title: 'INVADERS',  locked: true  },
];

const root = document.getElementById('app');
if (!root) throw new Error('#app missing');

const crt = new CrtPowerOn();
const wipe = new ScanlineWipe();

const carousel = new Carousel(SPECS, {
  onActivate: async (spec) => {
    console.log('ACTIVATE', spec.id);
    await crt.play();
    await new Promise((r) => setTimeout(r, 800));
    await wipe.play();
  },
  onDeny: (spec) => console.log('DENIED', spec.id),
  onFocusChanged: (spec) => console.log('FOCUS', spec.id),
});
root.appendChild(carousel.el);
carousel.observeResize();

const input = new InputManager();
input.attach();

function loop(now: number): void {
  const frame = input.poll();
  carousel.handleInput(frame, now);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
```

- [ ] **Step 4 — Verify in browser**

Run: `npm run dev`
Expected: Pressing Enter on Breakout plays a CRT power-on (squish to a bright line then expand) over the screen, holds black ~0.8 s, then a scanline wipe reveals the floor again. Stop server.

- [ ] **Step 5 — Commit**

```bash
git add src/shell/transitions/ src/main.ts
git commit -m "feat(shell): CrtPowerOn and ScanlineWipe transition primitives"
```

---

## Task 7 — GameHost

**Files:**
- Create: `src/runtime/GameHost.ts`
- Test: `tests/runtime/GameHost.test.ts`

`GameHost` owns the game canvas + RAF loop while a game is mounted, calling `tick`/`render` and catching faults.

- [ ] **Step 1 — Write the failing tests**

Create `tests/runtime/GameHost.test.ts`:

```ts
import { describe, it, expect, vi } from 'vitest';
import { GameHost } from '../../src/runtime/GameHost.js';
import type { GameModule, Services } from '../../src/runtime/GameModule.js';

function makeServices(overrides: Partial<Services> = {}): Services {
  return {
    audio: { play: vi.fn(), ambient: vi.fn() },
    scores: { get: () => [], qualifies: () => false, submit: vi.fn() },
    exit: vi.fn(),
    ...overrides,
  } as Services;
}

function makeGame(opts: {
  tickThrows?: boolean;
  mountThrows?: boolean;
} = {}): GameModule {
  return {
    meta: { id: 'fake', title: 'FAKE' },
    mount: vi.fn((host, services) => {
      if (opts.mountThrows) throw new Error('mount-bad');
      return {
        tick: vi.fn(() => {
          if (opts.tickThrows) throw new Error('tick-bad');
        }),
        render: vi.fn(),
        pause: vi.fn(),
        resume: vi.fn(),
        teardown: vi.fn(),
      };
    }),
  };
}

function makeCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 320; c.height = 240;
  return c;
}

describe('GameHost', () => {
  it('mounts game then ticks and renders each frame', () => {
    const canvas = makeCanvas();
    const game = makeGame();
    const services = makeServices();
    const host = new GameHost(canvas);
    const inst = host.mount(game, services);
    host.frame(16, { axis: { x: 0, y: 0 }, pressed: new Set(), held: new Set() });
    expect(inst.tick).toHaveBeenCalledTimes(1);
    expect(inst.render).toHaveBeenCalledTimes(1);
  });

  it('teardown is called on unmount', () => {
    const canvas = makeCanvas();
    const game = makeGame();
    const host = new GameHost(canvas);
    const inst = host.mount(game, makeServices());
    host.unmount();
    expect(inst.teardown).toHaveBeenCalledOnce();
  });

  it('catches mount throw and returns null', () => {
    const canvas = makeCanvas();
    const game = makeGame({ mountThrows: true });
    const host = new GameHost(canvas);
    const onCrash = vi.fn();
    host.onCrash = onCrash;
    const inst = host.mount(game, makeServices());
    expect(inst).toBeNull();
    expect(onCrash).toHaveBeenCalledOnce();
  });

  it('catches tick throw, calls teardown, and notifies onCrash', () => {
    const canvas = makeCanvas();
    const game = makeGame({ tickThrows: true });
    const host = new GameHost(canvas);
    const onCrash = vi.fn();
    host.onCrash = onCrash;
    const inst = host.mount(game, makeServices())!;
    expect(inst).not.toBeNull();
    host.frame(16, { axis: { x: 0, y: 0 }, pressed: new Set(), held: new Set() });
    expect(inst.teardown).toHaveBeenCalledOnce();
    expect(onCrash).toHaveBeenCalledOnce();
    // a second frame after crash must be a no-op
    host.frame(16, { axis: { x: 0, y: 0 }, pressed: new Set(), held: new Set() });
    expect(inst.tick).toHaveBeenCalledTimes(1); // still 1
  });
});
```

- [ ] **Step 2 — Run failing tests**

Run: `npx vitest run tests/runtime/GameHost.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3 — Implement `src/runtime/GameHost.ts`**

```ts
import type {
  GameModule, GameInstance, Services, InputFrame,
} from './GameModule.js';

export class GameHost {
  private instance: GameInstance | null = null;
  private ctx: CanvasRenderingContext2D;
  private crashed = false;
  onCrash: ((err: unknown) => void) | null = null;

  constructor(public readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('GameHost: canvas 2d ctx unavailable');
    this.ctx = ctx;
  }

  mount(game: GameModule, services: Services): GameInstance | null {
    this.crashed = false;
    try {
      this.instance = game.mount(
        { canvas: this.canvas, width: this.canvas.width, height: this.canvas.height },
        services,
      );
      return this.instance;
    } catch (err) {
      this.crash(err);
      return null;
    }
  }

  frame(dtMs: number, input: InputFrame): void {
    if (!this.instance || this.crashed) return;
    try {
      this.instance.tick(dtMs, input);
      this.instance.render(this.ctx);
    } catch (err) {
      this.crash(err);
    }
  }

  pause(): void { if (this.instance && !this.crashed) this.instance.pause(); }
  resume(): void { if (this.instance && !this.crashed) this.instance.resume(); }

  unmount(): void {
    if (this.instance && !this.crashed) {
      try { this.instance.teardown(); } catch { /* ignore on unmount */ }
    }
    this.instance = null;
    this.crashed = false;
  }

  private crash(err: unknown): void {
    if (this.instance && !this.crashed) {
      try { this.instance.teardown(); } catch { /* ignore */ }
    }
    this.crashed = true;
    this.onCrash?.(err);
  }
}
```

- [ ] **Step 4 — Run tests until they pass**

Run: `npx vitest run tests/runtime/GameHost.test.ts`
Expected: all 4 tests PASS.

- [ ] **Step 5 — Commit**

```bash
git add src/runtime/GameHost.ts tests/runtime/
git commit -m "feat(runtime): GameHost with crash isolation around mount/tick/render"
```

---

## Task 8 — HighScores

**Files:**
- Create: `src/persistence/HighScores.ts`
- Test: `tests/persistence/HighScores.test.ts`

- [ ] **Step 1 — Write the failing tests**

Create `tests/persistence/HighScores.test.ts`:

```ts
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
```

- [ ] **Step 2 — Run failing tests**

Run: `npx vitest run tests/persistence/HighScores.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3 — Implement `src/persistence/HighScores.ts`**

```ts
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
```

- [ ] **Step 4 — Run tests until they pass**

Run: `npx vitest run tests/persistence/HighScores.test.ts`
Expected: all 7 tests PASS.

- [ ] **Step 5 — Commit**

```bash
git add src/persistence/ tests/persistence/
git commit -m "feat(persistence): HighScores with top-10 + in-memory fallback"
```

---

## Task 9 — ChiptuneAudio

**Files:**
- Create: `src/audio/ChiptuneAudio.ts`

WebAudio output is hard to unit-test meaningfully; we verify behaviour by running the app and listening. We do verify the module type-checks and exposes the right surface.

- [ ] **Step 1 — Implement `src/audio/ChiptuneAudio.ts`**

```ts
import type { SfxName, AmbientName } from '../runtime/GameModule.js';

interface Recipe {
  type: OscillatorType;
  freqStart: number;
  freqEnd: number;
  durationMs: number;
  gainPeak: number;
}

const RECIPES: Record<SfxName, Recipe> = {
  'nav-blip':       { type: 'square',   freqStart: 880,  freqEnd: 880,  durationMs: 60,  gainPeak: 0.18 },
  'nav-deny':       { type: 'sawtooth', freqStart: 220,  freqEnd: 110,  durationMs: 120, gainPeak: 0.20 },
  'start-game':     { type: 'square',   freqStart: 440,  freqEnd: 1320, durationMs: 240, gainPeak: 0.25 },
  'paddle-bounce':  { type: 'square',   freqStart: 660,  freqEnd: 660,  durationMs: 50,  gainPeak: 0.20 },
  'wall-bounce':    { type: 'square',   freqStart: 440,  freqEnd: 440,  durationMs: 40,  gainPeak: 0.15 },
  'brick-break':    { type: 'square',   freqStart: 990,  freqEnd: 1320, durationMs: 80,  gainPeak: 0.22 },
  'life-lost':      { type: 'sawtooth', freqStart: 330,  freqEnd: 110,  durationMs: 360, gainPeak: 0.30 },
  'gameover':       { type: 'sawtooth', freqStart: 220,  freqEnd: 55,   durationMs: 800, gainPeak: 0.35 },
  'highscore':      { type: 'square',   freqStart: 660,  freqEnd: 1760, durationMs: 600, gainPeak: 0.28 },
};

export class ChiptuneAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private duck = 1;
  private ambient: { source: AudioBufferSourceNode; gain: GainNode } | null = null;

  private ensure(): AudioContext {
    if (!this.ctx) {
      const Ctx = (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext);
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.7;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  /** Call from a user-gesture handler to wake the AudioContext on browsers that block autoplay. */
  unlock(): void { this.ensure(); }

  play(sfx: SfxName): void {
    const recipe = RECIPES[sfx];
    if (!recipe) return;
    const ctx = this.ensure();
    if (!this.master) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = recipe.type;
    const t0 = ctx.currentTime;
    const t1 = t0 + recipe.durationMs / 1000;
    osc.frequency.setValueAtTime(recipe.freqStart, t0);
    osc.frequency.linearRampToValueAtTime(recipe.freqEnd, t1);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(recipe.gainPeak * this.duck, t0 + 0.005);
    gain.gain.linearRampToValueAtTime(0, t1);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t1 + 0.02);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
  }

  ambient(name: AmbientName, on: boolean): void {
    if (name !== 'floor-hum') return;
    const ctx = this.ensure();
    if (!this.master) return;
    if (on && !this.ambient) {
      const length = Math.floor(ctx.sampleRate * 1.0);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * 0.4;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 220;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.gain.linearRampToValueAtTime(0.06, ctx.currentTime + 0.4);
      source.connect(filter).connect(gain).connect(this.master);
      source.start();
      this.ambient = { source, gain };
    } else if (!on && this.ambient) {
      const { source, gain } = this.ambient;
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.3);
      setTimeout(() => { source.stop(); source.disconnect(); gain.disconnect(); }, 400);
      this.ambient = null;
    }
  }

  setDuck(factor: number): void {
    this.duck = Math.max(0.1, Math.min(1, factor));
  }
}
```

- [ ] **Step 2 — Type-check**

Run: `npx tsc --noEmit`
Expected: exit 0.

- [ ] **Step 3 — Commit**

```bash
git add src/audio/
git commit -m "feat(audio): ChiptuneAudio synth SFX + floor-hum ambient"
```

---

## Task 10 — Breakout pure logic: physics

**Files:**
- Create: `src/games/breakout/entities.ts`, `src/games/breakout/physics.ts`
- Test: `tests/games/breakout/physics.test.ts`

- [ ] **Step 1 — Define entity types in `src/games/breakout/entities.ts`**

```ts
export interface Ball {
  x: number; y: number;
  vx: number; vy: number;
  r: number;
}

export interface Paddle {
  x: number; y: number;
  w: number; h: number;
}

export interface Brick {
  x: number; y: number;
  w: number; h: number;
  hp: number;
  points: number;
  color: string;
}

export interface Bounds {
  width: number;
  height: number;
}
```

- [ ] **Step 2 — Write the failing tests**

Create `tests/games/breakout/physics.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import {
  reflectBallOnWalls, reflectBallOnPaddle, reflectBallOnBrick,
} from '../../../src/games/breakout/physics.js';
import type { Ball, Paddle, Brick, Bounds } from '../../../src/games/breakout/entities.js';

const bounds: Bounds = { width: 320, height: 240 };

function ball(over: Partial<Ball> = {}): Ball {
  return { x: 100, y: 100, vx: 0, vy: 0, r: 2, ...over };
}

describe('reflectBallOnWalls', () => {
  it('reflects off the left wall', () => {
    const b = ball({ x: 1, vx: -2 });
    reflectBallOnWalls(b, bounds);
    expect(b.x).toBe(b.r);
    expect(b.vx).toBe(2);
  });

  it('reflects off the right wall', () => {
    const b = ball({ x: 319, vx: 2 });
    reflectBallOnWalls(b, bounds);
    expect(b.x).toBe(bounds.width - b.r);
    expect(b.vx).toBe(-2);
  });

  it('reflects off the top wall', () => {
    const b = ball({ y: 0, vy: -2 });
    reflectBallOnWalls(b, bounds);
    expect(b.y).toBe(b.r);
    expect(b.vy).toBe(2);
  });

  it('does not reflect off the bottom (handled as life-lost elsewhere)', () => {
    const b = ball({ y: 240, vy: 2 });
    const before = { ...b };
    reflectBallOnWalls(b, bounds);
    expect(b.vy).toBe(before.vy);
  });
});

describe('reflectBallOnPaddle', () => {
  const paddle: Paddle = { x: 100, y: 220, w: 48, h: 6 };

  it('reflects ball moving down on top of paddle and steers by contact point', () => {
    const b = ball({ x: 124, y: 220, vx: 0, vy: 2 });
    const hit = reflectBallOnPaddle(b, paddle);
    expect(hit).toBe(true);
    expect(b.vy).toBeLessThan(0);
    expect(b.y).toBeLessThanOrEqual(paddle.y - b.r);
  });

  it('contact off-center adds horizontal velocity component', () => {
    const left  = ball({ x: 100, y: 220, vx: 0, vy: 2 });
    const right = ball({ x: 148, y: 220, vx: 0, vy: 2 });
    reflectBallOnPaddle(left, paddle);
    reflectBallOnPaddle(right, paddle);
    expect(left.vx).toBeLessThan(0);
    expect(right.vx).toBeGreaterThan(0);
  });

  it('returns false and does not modify ball when not overlapping', () => {
    const b = ball({ x: 200, y: 100, vy: 2 });
    const before = { ...b };
    expect(reflectBallOnPaddle(b, paddle)).toBe(false);
    expect(b).toEqual(before);
  });

  it('returns false when ball is moving upward (no double-bounce)', () => {
    const b = ball({ x: 124, y: 220, vy: -2 });
    expect(reflectBallOnPaddle(b, paddle)).toBe(false);
  });
});

describe('reflectBallOnBrick', () => {
  const brick: Brick = { x: 100, y: 60, w: 30, h: 10, hp: 1, points: 10, color: '#ff2bd6' };

  it('vertical hit reflects vy', () => {
    const b = ball({ x: 115, y: 70, vy: -2, vx: 0 });
    const hit = reflectBallOnBrick(b, brick);
    expect(hit).toBe(true);
    expect(b.vy).toBe(2);
  });

  it('horizontal hit reflects vx', () => {
    const b = ball({ x: 100, y: 65, vx: -2, vy: 0 });
    const hit = reflectBallOnBrick(b, brick);
    expect(hit).toBe(true);
    expect(b.vx).toBe(2);
  });

  it('returns false when ball does not overlap brick', () => {
    const b = ball({ x: 200, y: 200 });
    expect(reflectBallOnBrick(b, brick)).toBe(false);
  });
});
```

- [ ] **Step 3 — Run failing tests**

Run: `npx vitest run tests/games/breakout/physics.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 4 — Implement `src/games/breakout/physics.ts`**

```ts
import type { Ball, Paddle, Brick, Bounds } from './entities.js';

export function reflectBallOnWalls(b: Ball, bounds: Bounds): void {
  if (b.x - b.r < 0)        { b.x = b.r;                 b.vx = -b.vx; }
  if (b.x + b.r > bounds.width)  { b.x = bounds.width - b.r;  b.vx = -b.vx; }
  if (b.y - b.r < 0)        { b.y = b.r;                 b.vy = -b.vy; }
  // bottom is intentionally not reflected (life-lost handled by caller)
}

export function reflectBallOnPaddle(b: Ball, p: Paddle): boolean {
  if (b.vy <= 0) return false;
  const overlapsX = b.x + b.r >= p.x && b.x - b.r <= p.x + p.w;
  const overlapsY = b.y + b.r >= p.y && b.y - b.r <= p.y + p.h;
  if (!overlapsX || !overlapsY) return false;
  // place ball just above paddle
  b.y = p.y - b.r;
  // contact location on paddle, -1..1
  const t = (b.x - (p.x + p.w / 2)) / (p.w / 2);
  const speed = Math.hypot(b.vx, b.vy) || 2;
  // steer: blend incoming x with contact-based steer
  const steerX = Math.max(-1, Math.min(1, t));
  const angle = (steerX * Math.PI) / 3; // up to ±60° from vertical
  b.vx = Math.sin(angle) * speed;
  b.vy = -Math.abs(Math.cos(angle) * speed);
  return true;
}

export function reflectBallOnBrick(b: Ball, br: Brick): boolean {
  const overlapsX = b.x + b.r > br.x && b.x - b.r < br.x + br.w;
  const overlapsY = b.y + b.r > br.y && b.y - b.r < br.y + br.h;
  if (!overlapsX || !overlapsY) return false;
  // pick reflection axis by whichever penetration is smaller
  const penLeft   = (b.x + b.r) - br.x;
  const penRight  = (br.x + br.w) - (b.x - b.r);
  const penTop    = (b.y + b.r) - br.y;
  const penBottom = (br.y + br.h) - (b.y - b.r);
  const minH = Math.min(penLeft, penRight);
  const minV = Math.min(penTop, penBottom);
  if (minH < minV) b.vx = -b.vx;
  else             b.vy = -b.vy;
  return true;
}
```

- [ ] **Step 5 — Run tests until they pass**

Run: `npx vitest run tests/games/breakout/physics.test.ts`
Expected: all 11 tests PASS.

- [ ] **Step 6 — Commit**

```bash
git add src/games/breakout/entities.ts src/games/breakout/physics.ts tests/games/breakout/physics.test.ts
git commit -m "feat(breakout): pure collision/reflection physics with tests"
```

---

## Task 11 — Breakout pure logic: level

**Files:**
- Create: `src/games/breakout/level.ts`
- Test: `tests/games/breakout/level.test.ts`

- [ ] **Step 1 — Write the failing tests**

Create `tests/games/breakout/level.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { buildBricks, isClear } from '../../../src/games/breakout/level.js';

describe('buildBricks', () => {
  it('produces 8 columns × 6 rows = 48 bricks', () => {
    const bricks = buildBricks({ width: 320, height: 240 });
    expect(bricks).toHaveLength(48);
  });

  it('top two rows are magenta worth 50 points each', () => {
    const bricks = buildBricks({ width: 320, height: 240 });
    const top = bricks.filter((b) => b.points === 50);
    expect(top).toHaveLength(16);
    expect(top[0]?.color).toBe('#ff2bd6');
  });

  it('all bricks have hp=1', () => {
    const bricks = buildBricks({ width: 320, height: 240 });
    expect(bricks.every((b) => b.hp === 1)).toBe(true);
  });
});

describe('isClear', () => {
  it('false when any brick remains', () => {
    const bricks = buildBricks({ width: 320, height: 240 });
    expect(isClear(bricks)).toBe(false);
  });

  it('true when array is empty', () => {
    expect(isClear([])).toBe(true);
  });
});
```

- [ ] **Step 2 — Run failing tests**

Run: `npx vitest run tests/games/breakout/level.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3 — Implement `src/games/breakout/level.ts`**

```ts
import type { Brick, Bounds } from './entities.js';

const COLS = 8;
const ROWS = 6;
const ROW_PADDING_TOP = 24;
const SIDE_MARGIN = 8;
const ROW_HEIGHT = 10;
const ROW_GAP = 2;

const ROW_COLORS = [
  '#ff2bd6', '#ff2bd6',  // magenta — 50 pts
  '#ffe600', '#ffe600',  // yellow — 30 pts
  '#00f0ff', '#00f0ff',  // cyan   — 10 pts
];
const ROW_POINTS = [50, 50, 30, 30, 10, 10];

export function buildBricks(bounds: Bounds): Brick[] {
  const usableWidth = bounds.width - SIDE_MARGIN * 2;
  const brickW = usableWidth / COLS;
  const bricks: Brick[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      bricks.push({
        x: SIDE_MARGIN + c * brickW,
        y: ROW_PADDING_TOP + r * (ROW_HEIGHT + ROW_GAP),
        w: brickW - 1,
        h: ROW_HEIGHT,
        hp: 1,
        points: ROW_POINTS[r] ?? 10,
        color: ROW_COLORS[r] ?? '#fff',
      });
    }
  }
  return bricks;
}

export function isClear(bricks: Brick[]): boolean {
  return bricks.length === 0;
}
```

- [ ] **Step 4 — Run tests until they pass**

Run: `npx vitest run tests/games/breakout/level.test.ts`
Expected: all 5 tests PASS.

- [ ] **Step 5 — Commit**

```bash
git add src/games/breakout/level.ts tests/games/breakout/level.test.ts
git commit -m "feat(breakout): brick grid factory + clear detection"
```

---

## Task 12 — Breakout particles + screen shake

**Files:**
- Create: `src/games/breakout/particles.ts`

- [ ] **Step 1 — Implement `src/games/breakout/particles.ts`**

```ts
interface Spark {
  x: number; y: number;
  vx: number; vy: number;
  life: number;     // ms remaining
  maxLife: number;
  color: string;
  size: number;
}

export class ParticleField {
  private sparks: Spark[] = [];

  burst(x: number, y: number, color: string, count = 8): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.06 + Math.random() * 0.12; // px/ms
      this.sparks.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 350,
        maxLife: 350,
        color,
        size: 1.5 + Math.random() * 1.2,
      });
    }
  }

  tick(dtMs: number): void {
    for (const s of this.sparks) {
      s.x += s.vx * dtMs;
      s.y += s.vy * dtMs;
      s.vy += 0.0005 * dtMs; // gravity
      s.life -= dtMs;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
  }

  render(ctx: CanvasRenderingContext2D): void {
    const prev = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    for (const s of this.sparks) {
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.globalAlpha = alpha;
      ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = prev;
  }

  clear(): void { this.sparks.length = 0; }
}

export class ScreenShake {
  private remaining = 0;
  private intensity = 0;

  trigger(durationMs: number, intensity: number): void {
    this.remaining = Math.max(this.remaining, durationMs);
    this.intensity = Math.max(this.intensity, intensity);
  }

  tick(dtMs: number): void {
    this.remaining = Math.max(0, this.remaining - dtMs);
    if (this.remaining === 0) this.intensity = 0;
  }

  apply(ctx: CanvasRenderingContext2D): void {
    if (this.remaining <= 0) return;
    const k = this.intensity * (this.remaining > 0 ? 1 : 0);
    const dx = (Math.random() - 0.5) * 2 * k;
    const dy = (Math.random() - 0.5) * 2 * k;
    ctx.translate(dx, dy);
  }
}
```

- [ ] **Step 2 — Type-check**

Run: `npx tsc --noEmit`
Expected: exit 0.

- [ ] **Step 3 — Commit**

```bash
git add src/games/breakout/particles.ts
git commit -m "feat(breakout): additive particle bursts + screen shake helper"
```

---

## Task 13 — Breakout GameModule

**Files:**
- Create: `src/games/breakout/index.ts`, `src/games/breakout/attract.ts`

This wires the pure logic into a `GameModule` with state, input, rendering, and lifecycle.

- [ ] **Step 1 — Implement `src/games/breakout/index.ts`**

```ts
import type {
  GameModule, GameInstance, GameHost as GameHostInfo, Services, InputFrame,
} from '../../runtime/GameModule.js';
import type { Ball, Paddle, Brick, Bounds } from './entities.js';
import { reflectBallOnWalls, reflectBallOnPaddle, reflectBallOnBrick } from './physics.js';
import { buildBricks, isClear } from './level.js';
import { ParticleField, ScreenShake } from './particles.js';
import { makeAttract } from './attract.js';

const PLAYFIELD: Bounds = { width: 320, height: 240 };
const PADDLE_SPEED = 0.18;       // px/ms
const BALL_BASE_SPEED = 0.15;    // px/ms
const SPEEDUP_PER_LEVEL = 1.05;
const FLASH_DURATION_MS = 700;

type Phase = 'attached' | 'live' | 'levelClear' | 'lifeLost' | 'over';

class BreakoutInstance implements GameInstance {
  private paddle: Paddle = { x: 0, y: 0, w: 48, h: 6 };
  private ball: Ball = { x: 0, y: 0, vx: 0, vy: 0, r: 2 };
  private bricks: Brick[] = [];
  private particles = new ParticleField();
  private shake = new ScreenShake();
  private score = 0;
  private lives = 3;
  private level = 1;
  private phase: Phase = 'attached';
  private flashTimer = 0;
  private paused = false;

  constructor(private host: GameHostInfo, private services: Services) {
    this.resetForLevel(1);
  }

  private resetForLevel(level: number): void {
    this.level = level;
    this.bricks = buildBricks(PLAYFIELD);
    this.paddle = { x: PLAYFIELD.width / 2 - 24, y: PLAYFIELD.height - 18, w: 48, h: 6 };
    this.attachBall();
  }

  private attachBall(): void {
    this.ball = { x: this.paddle.x + this.paddle.w / 2, y: this.paddle.y - 4, vx: 0, vy: 0, r: 2 };
    this.phase = 'attached';
  }

  pause(): void { this.paused = true; }
  resume(): void { this.paused = false; }
  teardown(): void { this.particles.clear(); }

  tick(dtMs: number, input: InputFrame): void {
    if (this.paused || this.phase === 'over') return;

    // paddle motion
    const ax = input.axis.x;
    this.paddle.x += ax * PADDLE_SPEED * dtMs;
    if (this.paddle.x < 0) this.paddle.x = 0;
    if (this.paddle.x + this.paddle.w > PLAYFIELD.width) this.paddle.x = PLAYFIELD.width - this.paddle.w;

    if (this.phase === 'attached') {
      this.ball.x = this.paddle.x + this.paddle.w / 2;
      this.ball.y = this.paddle.y - this.ball.r;
      if (input.pressed.has('a')) {
        const speed = BALL_BASE_SPEED * Math.pow(SPEEDUP_PER_LEVEL, this.level - 1);
        const angle = (Math.random() - 0.5) * (Math.PI / 1.5);
        this.ball.vx = Math.sin(angle) * speed;
        this.ball.vy = -Math.abs(Math.cos(angle) * speed);
        this.phase = 'live';
        this.services.audio.play('start-game');
      }
      this.particles.tick(dtMs);
      this.shake.tick(dtMs);
      return;
    }

    if (this.phase === 'levelClear') {
      this.flashTimer -= dtMs;
      if (this.flashTimer <= 0) {
        this.resetForLevel(this.level + 1);
      }
      this.particles.tick(dtMs);
      this.shake.tick(dtMs);
      return;
    }

    if (this.phase === 'lifeLost') {
      this.flashTimer -= dtMs;
      if (this.flashTimer <= 0) {
        this.attachBall();
      }
      this.particles.tick(dtMs);
      this.shake.tick(dtMs);
      return;
    }

    // live phase
    this.ball.x += this.ball.vx * dtMs;
    this.ball.y += this.ball.vy * dtMs;

    const beforeVx = this.ball.vx;
    const beforeVy = this.ball.vy;
    reflectBallOnWalls(this.ball, PLAYFIELD);
    if (this.ball.vx !== beforeVx || this.ball.vy !== beforeVy) {
      this.services.audio.play('wall-bounce');
    }

    if (reflectBallOnPaddle(this.ball, this.paddle)) {
      this.services.audio.play('paddle-bounce');
    }

    for (let i = this.bricks.length - 1; i >= 0; i--) {
      const br = this.bricks[i]!;
      if (reflectBallOnBrick(this.ball, br)) {
        this.score += br.points;
        this.particles.burst(br.x + br.w / 2, br.y + br.h / 2, br.color, 8);
        this.bricks.splice(i, 1);
        this.services.audio.play('brick-break');
        break;
      }
    }

    if (this.ball.y - this.ball.r > PLAYFIELD.height) {
      this.lives -= 1;
      this.shake.trigger(200, 4);
      this.services.audio.play('life-lost');
      if (this.lives <= 0) {
        this.phase = 'over';
        this.services.audio.play('gameover');
        this.services.exit('gameover', this.score);
        return;
      }
      this.phase = 'lifeLost';
      this.flashTimer = FLASH_DURATION_MS;
    }

    if (isClear(this.bricks)) {
      this.phase = 'levelClear';
      this.flashTimer = FLASH_DURATION_MS;
    }

    this.particles.tick(dtMs);
    this.shake.tick(dtMs);
  }

  render(ctx: CanvasRenderingContext2D): void {
    const cw = this.host.canvas.width;
    const ch = this.host.canvas.height;
    // Letterbox: fit PLAYFIELD into canvas preserving aspect.
    const scale = Math.min(cw / PLAYFIELD.width, ch / PLAYFIELD.height);
    const ox = (cw - PLAYFIELD.width * scale) / 2;
    const oy = (ch - PLAYFIELD.height * scale) / 2;

    ctx.save();
    ctx.fillStyle = '#0a0118';
    ctx.fillRect(0, 0, cw, ch);
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    this.shake.apply(ctx);

    // bricks
    for (const b of this.bricks) {
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, b.w, b.h);
    }

    // paddle
    ctx.fillStyle = '#50fa7b';
    ctx.fillRect(this.paddle.x, this.paddle.y, this.paddle.w, this.paddle.h);

    // ball
    ctx.fillStyle = '#fff';
    ctx.fillRect(this.ball.x - this.ball.r, this.ball.y - this.ball.r, this.ball.r * 2, this.ball.r * 2);

    // particles
    this.particles.render(ctx);

    // HUD
    ctx.fillStyle = '#00f0ff';
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.fillText(`SCORE ${this.score.toString().padStart(5, '0')}`, 4, 10);
    ctx.fillStyle = '#ffe600';
    ctx.fillText(`L${this.level}  ♥${this.lives}`, PLAYFIELD.width - 60, 10);

    if (this.phase === 'levelClear') {
      ctx.fillStyle = '#ffe600';
      ctx.font = '12px "Press Start 2P", monospace';
      ctx.fillText('LEVEL CLEAR', PLAYFIELD.width / 2 - 50, PLAYFIELD.height / 2);
    } else if (this.phase === 'lifeLost') {
      ctx.fillStyle = '#ff2bd6';
      ctx.font = '10px "Press Start 2P", monospace';
      ctx.fillText('READY...', PLAYFIELD.width / 2 - 30, PLAYFIELD.height / 2);
    }

    ctx.restore();

    if (this.paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, cw, ch);
      ctx.fillStyle = '#00f0ff';
      ctx.font = '14px "Press Start 2P", monospace';
      ctx.fillText('PAUSED', cw / 2 - 36, ch / 2);
    }
  }
}

const breakout: GameModule = {
  meta: { id: 'breakout', title: 'BREAKOUT', paletteHint: ['#ff2bd6', '#ffe600', '#00f0ff'] },
  mount(host, services) {
    return new BreakoutInstance(host, services);
  },
  attract(canvas) {
    return makeAttract(canvas);
  },
};

export default breakout;
```

- [ ] **Step 2 — Implement `src/games/breakout/attract.ts`**

```ts
import type { AttractHandle } from '../../runtime/GameModule.js';
import type { Ball, Paddle, Brick, Bounds } from './entities.js';
import { reflectBallOnWalls, reflectBallOnPaddle, reflectBallOnBrick } from './physics.js';
import { buildBricks } from './level.js';
import { ParticleField } from './particles.js';

const PLAYFIELD: Bounds = { width: 320, height: 240 };
const BALL_SPEED = 0.18;

export function makeAttract(canvas: HTMLCanvasElement): AttractHandle {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('attract: 2d ctx unavailable');

  let bricks: Brick[] = buildBricks(PLAYFIELD);
  const paddle: Paddle = { x: PLAYFIELD.width / 2 - 24, y: PLAYFIELD.height - 18, w: 48, h: 6 };
  const ball: Ball = { x: PLAYFIELD.width / 2, y: PLAYFIELD.height / 2, vx: BALL_SPEED * 0.7, vy: BALL_SPEED * 0.7, r: 2 };
  const particles = new ParticleField();

  function reset(): void {
    bricks = buildBricks(PLAYFIELD);
    ball.x = PLAYFIELD.width / 2; ball.y = PLAYFIELD.height / 2;
    ball.vx = BALL_SPEED * 0.7;   ball.vy = BALL_SPEED * 0.7;
    particles.clear();
  }

  function tick(dt: number): void {
    paddle.x = ball.x - paddle.w / 2;
    paddle.x = Math.max(0, Math.min(PLAYFIELD.width - paddle.w, paddle.x));

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    reflectBallOnWalls(ball, PLAYFIELD);
    reflectBallOnPaddle(ball, paddle);
    for (let i = bricks.length - 1; i >= 0; i--) {
      const br = bricks[i]!;
      if (reflectBallOnBrick(ball, br)) {
        particles.burst(br.x + br.w / 2, br.y + br.h / 2, br.color, 6);
        bricks.splice(i, 1);
        break;
      }
    }
    if (ball.y > PLAYFIELD.height || bricks.length === 0) reset();
    particles.tick(dt);
  }

  function render(ctx2: CanvasRenderingContext2D): void {
    const cw = canvas.width, ch = canvas.height;
    const scale = Math.min(cw / PLAYFIELD.width, ch / PLAYFIELD.height);
    const ox = (cw - PLAYFIELD.width * scale) / 2;
    const oy = (ch - PLAYFIELD.height * scale) / 2;
    ctx2.fillStyle = '#000';
    ctx2.fillRect(0, 0, cw, ch);
    ctx2.save();
    ctx2.translate(ox, oy);
    ctx2.scale(scale, scale);
    for (const b of bricks) {
      ctx2.fillStyle = b.color;
      ctx2.fillRect(b.x, b.y, b.w, b.h);
    }
    ctx2.fillStyle = '#50fa7b';
    ctx2.fillRect(paddle.x, paddle.y, paddle.w, paddle.h);
    ctx2.fillStyle = '#fff';
    ctx2.fillRect(ball.x - ball.r, ball.y - ball.r, ball.r * 2, ball.r * 2);
    particles.render(ctx2);
    ctx2.restore();
  }

  return {
    tick,
    render,
    teardown() { particles.clear(); },
  };
}
```

- [ ] **Step 3 — Type-check**

Run: `npx tsc --noEmit`
Expected: exit 0.

- [ ] **Step 4 — Commit**

```bash
git add src/games/breakout/index.ts src/games/breakout/attract.ts
git commit -m "feat(breakout): GameModule + attract-mode wired to physics/level"
```

---

## Task 14 — InitialsEntry

**Files:**
- Create: `src/shell/highscore-entry/InitialsEntry.ts`

- [ ] **Step 1 — Implement `src/shell/highscore-entry/InitialsEntry.ts`**

```ts
import type { InputFrame } from '../../runtime/GameModule.js';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ '; // space last
const IDLE_TIMEOUT_MS = 12_000;
const REPEAT_INITIAL_MS = 280;
const REPEAT_INTERVAL_MS = 110;

export interface InitialsEntryProps {
  score: number;
  onSubmit(initials: string): void;
}

export class InitialsEntry {
  readonly el: HTMLDivElement;
  private slotIdx = 0;
  private letters: number[] = [0, 0, 0]; // indexes into ALPHABET
  private idleSince: number;
  private lastRepeatAt = 0;
  private repeatDir: -1 | 0 | 1 = 0;
  private done = false;

  constructor(private props: InitialsEntryProps) {
    this.el = document.createElement('div');
    this.el.style.cssText = `
      position: fixed; inset: 0; z-index: 8000;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      background: radial-gradient(ellipse at 50% 50%, var(--bg-mid), var(--bg-deep));
      color: #fff; font-family: var(--font-pixel);
    `;
    this.el.innerHTML = `
      <div style="color: var(--neon-yellow); text-shadow: var(--glow-yellow); letter-spacing: 4px; font-size: 18px;">NEW HIGH SCORE</div>
      <div style="margin-top: 14px; color: var(--neon-cyan); font-size: 12px;">SCORE ${this.props.score}</div>
      <div data-slots style="display:flex; gap: 24px; margin-top: 36px; font-size: 36px;"></div>
      <div style="margin-top: 28px; color: var(--neon-cyan); font-size: 9px; letter-spacing: 2px;">▲▼ LETTER &nbsp; ◀▶ SLOT &nbsp; ⏎ CONFIRM</div>
    `;
    this.idleSince = performance.now();
    this.render();
  }

  private renderSlot(active: boolean, char: string): string {
    const color = active ? 'var(--neon-magenta)' : '#666';
    const glow = active ? 'text-shadow: var(--glow-magenta);' : '';
    return `<span style="color:${color}; ${glow}">${char === ' ' ? '_' : char}</span>`;
  }

  private render(): void {
    const slots = this.el.querySelector('[data-slots]') as HTMLDivElement;
    slots.innerHTML = this.letters
      .map((idx, i) => this.renderSlot(i === this.slotIdx, ALPHABET[idx] ?? 'A'))
      .join('');
  }

  handleInput(frame: InputFrame, nowMs: number): void {
    if (this.done) return;

    const anyInput =
      frame.pressed.size > 0 || Math.abs(frame.axis.x) > 0.5 || Math.abs(frame.axis.y) > 0.5;
    if (anyInput) this.idleSince = nowMs;

    if (nowMs - this.idleSince > IDLE_TIMEOUT_MS) {
      this.submit();
      return;
    }

    if (frame.pressed.has('left'))  this.slotIdx = (this.slotIdx + 2) % 3;
    if (frame.pressed.has('right')) this.slotIdx = (this.slotIdx + 1) % 3;

    // up/down with repeat
    if (frame.pressed.has('up'))   this.cycleLetter(-1, nowMs);
    if (frame.pressed.has('down')) this.cycleLetter(1, nowMs);
    if (this.repeatDir !== 0) {
      const stillHeld =
        (this.repeatDir === -1 && frame.held.has('up')) ||
        (this.repeatDir === 1 && frame.held.has('down'));
      if (!stillHeld) this.repeatDir = 0;
      else if (nowMs >= this.lastRepeatAt + REPEAT_INTERVAL_MS) {
        this.cycleLetter(this.repeatDir, nowMs);
      }
    }

    if (frame.pressed.has('start') || frame.pressed.has('a')) {
      this.submit();
    }

    this.render();
  }

  private cycleLetter(dir: -1 | 1, nowMs: number): void {
    const cur = this.letters[this.slotIdx] ?? 0;
    this.letters[this.slotIdx] = (cur + dir + ALPHABET.length) % ALPHABET.length;
    this.repeatDir = dir;
    this.lastRepeatAt = nowMs + (this.lastRepeatAt === 0 ? REPEAT_INITIAL_MS - REPEAT_INTERVAL_MS : 0);
  }

  private submit(): void {
    if (this.done) return;
    this.done = true;
    const initials = this.letters.map((i) => ALPHABET[i] ?? 'A').join('').replace(/\s+$/, '').padEnd(3, 'A');
    this.props.onSubmit(initials);
  }

  destroy(): void { this.el.remove(); }
}
```

- [ ] **Step 2 — Type-check**

Run: `npx tsc --noEmit`
Expected: exit 0.

- [ ] **Step 3 — Commit**

```bash
git add src/shell/highscore-entry/
git commit -m "feat(shell): InitialsEntry letter scroller for new high scores"
```

---

## Task 15 — Services + App state machine

**Files:**
- Create: `src/runtime/Services.ts`, `src/shell/App.ts`
- Modify: `src/main.ts`

This task does the integration: a real `Services` implementation, the top-level state machine, and end-to-end gameplay flow including transitions and high-score entry.

- [ ] **Step 1 — Create `src/runtime/Services.ts`**

```ts
import type { Services, SfxName, AmbientName, ScoreEntry } from './GameModule.js';
import type { ChiptuneAudio } from '../audio/ChiptuneAudio.js';
import type { HighScores } from '../persistence/HighScores.js';

export interface BuildServicesArgs {
  audio: ChiptuneAudio;
  scores: HighScores;
  gameId: string;
  onExit(reason: 'quit' | 'gameover', finalScore?: number): void;
  hasGamepad(): boolean;
}

export function buildServices(args: BuildServicesArgs): Services {
  const services: Services = {
    audio: {
      play: (sfx: SfxName) => args.audio.play(sfx),
      ambient: (name: AmbientName, on: boolean) => args.audio.ambient(name, on),
    },
    scores: {
      get: (): ScoreEntry[] => args.scores.get(args.gameId),
      qualifies: (score: number) => args.scores.qualifies(args.gameId, score),
      submit: (score: number, initials: string) => args.scores.submit(args.gameId, score, initials),
    },
    exit: (reason, finalScore) => args.onExit(reason, finalScore),
  };
  if (args.hasGamepad()) {
    services.vibrate = (pattern) => {
      const pads = navigator.getGamepads?.();
      const pad = pads?.[0];
      const actuator = (pad as Gamepad & { vibrationActuator?: GamepadHapticActuator })?.vibrationActuator;
      if (actuator && 'playEffect' in actuator) {
        (actuator as { playEffect: (type: string, opts: object) => Promise<unknown> })
          .playEffect('dual-rumble', {
            startDelay: 0,
            duration: pattern[0] ?? 100,
            weakMagnitude: 0.5,
            strongMagnitude: 0.5,
          })
          .catch(() => { /* ignore */ });
      }
    };
  }
  return services;
}
```

- [ ] **Step 2 — Create `src/shell/App.ts`**

```ts
import { Carousel } from './carousel/Carousel.js';
import { CrtPowerOn } from './transitions/CrtPowerOn.js';
import { ScanlineWipe } from './transitions/ScanlineWipe.js';
import { GameHost } from '../runtime/GameHost.js';
import { buildServices } from '../runtime/Services.js';
import { ChiptuneAudio } from '../audio/ChiptuneAudio.js';
import { HighScores } from '../persistence/HighScores.js';
import { InputManager } from '../input/InputManager.js';
import { InitialsEntry } from './highscore-entry/InitialsEntry.js';
import type { CabinetSpec } from './cabinet/Cabinet.js';
import type { GameModule, AttractHandle } from '../runtime/GameModule.js';

import breakout from '../games/breakout/index.js';

const SPECS: CabinetSpec[] = [
  { id: 'snake',     title: 'SNAKE',     locked: true  },
  { id: 'pong',      title: 'PONG',      locked: true  },
  { id: 'breakout',  title: 'BREAKOUT',  locked: false },
  { id: 'tetris',    title: 'TETRIS',    locked: true  },
  { id: 'invaders',  title: 'INVADERS',  locked: true  },
];

const GAMES: Record<string, GameModule> = {
  breakout,
};

type Phase =
  | { kind: 'FLOOR' }
  | { kind: 'TRANSITION_IN'; gameId: string }
  | { kind: 'PLAYING'; gameId: string }
  | { kind: 'TRANSITION_OUT' }
  | { kind: 'HIGHSCORE_ENTRY'; gameId: string; score: number };

export class App {
  private root: HTMLElement;
  private carousel: Carousel;
  private crt = new CrtPowerOn();
  private wipe = new ScanlineWipe();
  private input = new InputManager();
  private audio = new ChiptuneAudio();
  private scores = new HighScores();
  private gameLayer: HTMLDivElement;
  private gameCanvas: HTMLCanvasElement;
  private gameHost: GameHost;
  private currentAttract: AttractHandle | null = null;
  private currentAttractCabinetId: string | null = null;
  private phase: Phase = { kind: 'FLOOR' };
  private startedAudio = false;
  private hasGamepad = false;
  private prevTickAt: number | null = null;
  private toast: HTMLDivElement | null = null;
  private banner: HTMLDivElement | null = null;
  private initialsEntry: InitialsEntry | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
    this.carousel = new Carousel(SPECS, {
      onActivate: (spec) => this.activateCabinet(spec),
      onDeny: () => this.audio.play('nav-deny'),
      onFocusChanged: (spec) => this.swapAttractTo(spec),
    });
    root.appendChild(this.carousel.el);
    this.carousel.observeResize();

    this.gameLayer = document.createElement('div');
    this.gameLayer.style.cssText = `
      position: fixed; inset: 0; display: none; align-items: center; justify-content: center;
      background: #000; z-index: 5000;
    `;
    this.gameCanvas = document.createElement('canvas');
    this.gameCanvas.width = 640;
    this.gameCanvas.height = 480;
    this.gameCanvas.style.cssText = `
      width: min(90vw, 90vh * 4 / 3);
      height: auto;
      aspect-ratio: 4 / 3;
      box-shadow: 0 0 40px rgba(255, 43, 214, 0.5);
      image-rendering: pixelated;
    `;
    this.gameLayer.appendChild(this.gameCanvas);
    document.body.appendChild(this.gameLayer);

    this.gameHost = new GameHost(this.gameCanvas);
    this.gameHost.onCrash = () => this.handleCrash();

    window.addEventListener('gamepadconnected', () => {
      this.hasGamepad = true;
      this.flashBanner('PLAYER 1 READY');
    });
    window.addEventListener('gamepaddisconnected', () => {
      // we don't drop hasGamepad mid-session — keyboard remains, vibration just no-ops
    });

    this.input.attach();

    // first user gesture wakes audio + ambient
    const wake = (): void => {
      if (this.startedAudio) return;
      this.startedAudio = true;
      this.audio.unlock();
      this.audio.ambient('floor-hum', true);
      window.removeEventListener('keydown', wake);
      window.removeEventListener('pointerdown', wake);
    };
    window.addEventListener('keydown', wake, { once: false });
    window.addEventListener('pointerdown', wake, { once: false });

    if (this.scores.persistenceFailed) {
      // unlikely on initial load, but check after first write
    }

    // initial attract
    this.swapAttractTo(this.carousel.focusedSpec);
  }

  start(): void {
    requestAnimationFrame((t) => this.frame(t));
  }

  private frame(now: number): void {
    const dt = this.prevTickAt == null ? 16 : now - this.prevTickAt;
    this.prevTickAt = now;

    const input = this.input.poll();

    switch (this.phase.kind) {
      case 'FLOOR': {
        this.carousel.handleInput(input, now);
        this.tickAttract(now);
        break;
      }
      case 'PLAYING': {
        if (input.pressed.has('start') && input.held.has('select')) {
          this.gameHost.unmount();
          void this.transitionToFloor();
          break;
        }
        if (input.pressed.has('start') && !input.held.has('select')) {
          // pause toggle is left to the game's instance via tick; but we handle a top-level pause
          this.gameHost.pause();
          // simple: unpause on next start press isn't tracked here — game decides
        }
        this.gameHost.frame(dt, input);
        break;
      }
      case 'HIGHSCORE_ENTRY': {
        this.initialsEntry?.handleInput(input, now);
        break;
      }
      case 'TRANSITION_IN':
      case 'TRANSITION_OUT': {
        // input ignored during transitions
        break;
      }
    }

    requestAnimationFrame((t) => this.frame(t));
  }

  private tickAttract(now: number): void {
    if (!this.currentAttract) return;
    this.carousel.focusedCabinet.tickAttract(now);
  }

  private swapAttractTo(spec: CabinetSpec): void {
    if (this.currentAttractCabinetId === spec.id) return;
    for (const c of this.carousel.cabinets) c.setAttract(null);
    this.currentAttract = null;
    this.currentAttractCabinetId = null;

    if (spec.locked) return;
    const game = GAMES[spec.id];
    if (!game?.attract) return;
    const cab = this.carousel.focusedCabinet;
    const handle = game.attract(cab.screenCanvas);
    cab.setAttract(handle);
    this.currentAttract = handle;
    this.currentAttractCabinetId = spec.id;
  }

  private async activateCabinet(spec: CabinetSpec): Promise<void> {
    const game = GAMES[spec.id];
    if (!game) {
      this.audio.play('nav-deny');
      return;
    }
    this.audio.play('start-game');
    this.phase = { kind: 'TRANSITION_IN', gameId: spec.id };
    this.audio.setDuck(0.4);
    await this.crt.play();
    this.gameLayer.style.display = 'flex';
    const services = buildServices({
      audio: this.audio,
      scores: this.scores,
      gameId: spec.id,
      onExit: (reason, finalScore) => this.onGameExit(spec.id, reason, finalScore),
      hasGamepad: () => this.hasGamepad,
    });
    const inst = this.gameHost.mount(game, services);
    if (!inst) {
      // mount crashed — return to floor
      await this.transitionToFloor();
      this.flashToast('CABINET OUT OF ORDER');
      return;
    }
    this.phase = { kind: 'PLAYING', gameId: spec.id };
  }

  private onGameExit(gameId: string, reason: 'quit' | 'gameover', finalScore?: number): void {
    if (reason === 'gameover' && typeof finalScore === 'number' && this.scores.qualifies(gameId, finalScore)) {
      this.gameHost.unmount();
      this.gameLayer.style.display = 'none';
      this.audio.play('highscore');
      this.openInitialsEntry(gameId, finalScore);
    } else {
      this.gameHost.unmount();
      void this.transitionToFloor();
    }
  }

  private openInitialsEntry(gameId: string, score: number): void {
    const entry = new InitialsEntry({
      score,
      onSubmit: (initials) => {
        this.scores.submit(gameId, score, initials);
        if (this.scores.persistenceFailed) this.flashToast('SCORES NOT SAVED');
        entry.destroy();
        this.initialsEntry = null;
        void this.transitionToFloor();
      },
    });
    document.body.appendChild(entry.el);
    this.initialsEntry = entry;
    this.phase = { kind: 'HIGHSCORE_ENTRY', gameId, score };
  }

  private async transitionToFloor(): Promise<void> {
    this.phase = { kind: 'TRANSITION_OUT' };
    this.audio.setDuck(1);
    await this.wipe.play();
    this.gameLayer.style.display = 'none';
    this.phase = { kind: 'FLOOR' };
  }

  private handleCrash(): void {
    console.error('[GameHost] crashed');
    this.flashToast('CABINET OUT OF ORDER');
    void this.transitionToFloor();
  }

  private flashBanner(text: string): void {
    if (this.banner) this.banner.remove();
    const b = document.createElement('div');
    b.textContent = text;
    b.style.cssText = `
      position: fixed; top: 24px; left: 50%; transform: translateX(-50%);
      color: var(--neon-cyan); text-shadow: var(--glow-cyan);
      font-family: var(--font-pixel); font-size: 12px; letter-spacing: 3px;
      z-index: 7000; padding: 8px 14px;
      border: 1px solid var(--neon-cyan); border-radius: 4px;
      background: rgba(0, 0, 0, 0.6);
    `;
    document.body.appendChild(b);
    this.banner = b;
    setTimeout(() => { b.remove(); if (this.banner === b) this.banner = null; }, 2500);
  }

  private flashToast(text: string): void {
    if (this.toast) this.toast.remove();
    const t = document.createElement('div');
    t.textContent = text;
    t.style.cssText = `
      position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%);
      color: var(--neon-yellow); text-shadow: var(--glow-yellow);
      font-family: var(--font-pixel); font-size: 9px; letter-spacing: 2px;
      z-index: 7000; padding: 6px 10px;
      border: 1px solid var(--neon-yellow); background: rgba(0,0,0,0.6);
    `;
    document.body.appendChild(t);
    this.toast = t;
    setTimeout(() => { t.remove(); if (this.toast === t) this.toast = null; }, 3500);
  }
}
```

- [ ] **Step 3 — Replace `src/main.ts`**

```ts
import { App } from './shell/App.js';

const root = document.getElementById('app');
if (!root) throw new Error('#app missing');
const app = new App(root);
app.start();
```

- [ ] **Step 4 — Type-check**

Run: `npx tsc --noEmit`
Expected: exit 0.

- [ ] **Step 5 — End-to-end manual smoke**

Run: `npm run dev`
Open the URL.
- Carousel scrolls with arrow keys, wraps.
- After first key press, a low ambient hum starts (use headphones if quiet).
- Press Enter on Breakout: CRT power-on transition plays, then Breakout appears.
- Press Space to launch the ball; play until game over.
- If your score qualifies, initials entry appears; pick letters and press Enter.
- Scanline wipe returns to the floor; high-score persists across reload.
- Press Enter on a locked cabinet: deny blip; no transition.
- Connect a gamepad (USB or BT) on FLOOR: "PLAYER 1 READY" banner flashes; d-pad and stick navigate; A button (button 0) launches ball in Breakout.
- Force-quit during play with Shift+Enter (`select`+`start`) returns to floor.
Stop server.

- [ ] **Step 6 — Commit**

```bash
git add src/runtime/Services.ts src/shell/App.ts src/main.ts
git commit -m "feat(shell): App state machine integrating carousel, transitions, and Breakout end-to-end"
```

---

## Task 16 — Polish pass

**Files:**
- Modify: `src/styles/global.css`, `src/shell/cabinet/cabinet.css`, `src/shell/transitions/CrtPowerOn.ts`, `src/shell/transitions/ScanlineWipe.ts`, `src/games/breakout/index.ts`

This is a focused tuning pass against the manual checklist in the spec. No new features; only adjustments to make the existing pieces feel right together.

- [ ] **Step 1 — Add a global scanline overlay layer**

Append to `src/styles/global.css`:

```css
#app::after {
  content: '';
  position: absolute; inset: 0;
  pointer-events: none;
  background: repeating-linear-gradient(
    0deg,
    rgba(0, 0, 0, 0.18) 0,
    rgba(0, 0, 0, 0.18) 1px,
    transparent 1px,
    transparent 3px
  );
  mix-blend-mode: multiply;
  z-index: 6000;
}
```

- [ ] **Step 2 — Tune cabinet glow per focus class**

Append to `src/shell/cabinet/cabinet.css`:

```css
.carousel__slot--focused .cabinet {
  box-shadow:
    0 0 22px rgba(255, 43, 214, 0.85),
    0 0 50px rgba(255, 43, 214, 0.4),
    inset 0 0 18px rgba(0, 240, 255, 0.35);
}
.carousel__slot--near .cabinet {
  box-shadow: 0 0 10px rgba(255, 43, 214, 0.4);
}
.carousel__slot--far .cabinet {
  box-shadow: 0 0 4px rgba(255, 43, 214, 0.2);
}
```

- [ ] **Step 3 — Manual checklist run from the spec**

Run: `npm run dev` and walk through the spec's §7 checklist:
- [ ] Carousel scrolls smoothly with keyboard repeat.
- [ ] Gamepad connect mid-floor flashes the banner; navigation works via stick and d-pad.
- [ ] CrtPowerOn looks like a CRT powering on (squish → bright line → expand).
- [ ] ScanlineWipe reveals the floor cleanly with a noise blip mid-wipe.
- [ ] Breakout brick break produces a particle burst and `brick-break` SFX.
- [ ] Game-over with qualifying score shows initials entry; entered initials persist after reload.
- [ ] Force-quit (`start+select`) returns to floor and the cabinet's attract resumes.
Tune timings if any item feels off. Capture any defects discovered as separate follow-up tasks rather than expanding scope here.

- [ ] **Step 4 — Final type-check + full test run**

Run: `npx tsc --noEmit`
Expected: exit 0.
Run: `npx vitest run`
Expected: all tests PASS across InputManager, GameHost, HighScores, physics, level.

- [ ] **Step 5 — Commit polish**

```bash
git add -A
git commit -m "feat(shell): polish pass — scanline overlay, focus-tier cabinet glow"
```

---

## Self-Review Notes

This plan walks every requirement from the spec in order. Tasks 1–3 set up the project, types, and input. Tasks 4–6 build the visible shell (cabinet, carousel, transitions). Tasks 7–9 add the runtime contract, scoring, and audio. Tasks 10–13 build Breakout from pure logic outward. Tasks 14–15 wire the high-score flow and the App state machine end-to-end. Task 16 is the polish/manual-verification pass that closes the spec.

Cross-checks performed:
- All `Action` and SFX names used in code match the unions defined in `GameModule.ts` (Task 2).
- `services.exit` signature is identical between contract (Task 2), `Services` impl (Task 15), and Breakout's calls (Task 13).
- `GameHost.mount` returns `GameInstance | null`; the only caller (`App.activateCabinet`) checks for null and falls back to a toast.
- `Cabinet` exposes `setAttract`/`tickAttract` and `App` calls them via the carousel's cabinet array.
- `InitialsEntry.handleInput` consumes the same `InputFrame` shape as the rest of the app.
- All test files align with their module paths and the test runner glob `tests/**/*.test.ts`.
