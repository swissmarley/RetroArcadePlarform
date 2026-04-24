# Retro Arcade Platform — v1 Design

**Date:** 2026-04-25
**Status:** approved (brainstorm), awaiting plan
**Scope:** Platform shell + input layer + 1 reference game (Breakout). Future games are follow-on specs.

## 1. Goals

A web-based retro arcade platform. The user opens a single page, lands on an 80s-neon arcade-floor carousel of pixel-art cabinets, navigates with keyboard or gamepad, presses Start on a cabinet, sees a CRT-flicker transition, then plays the embedded game. Quitting returns to the floor.

v1 ships:

- The arcade-floor shell with full polish (carousel, transitions, scanlines, glow, ambient hum).
- A unified input layer covering keyboard and the Web Gamepad API.
- A `GameModule` runtime contract that every future game will implement.
- Breakout as the one fully-playable reference game.
- Four placeholder "COMING SOON" cabinets so the arcade feels populated.
- Persistent high scores (per-game top-10, 3-letter initials).
- Chiptune SFX + ambient floor hum.
- Live attract-mode demo on the focused cabinet's screen (Breakout only in v1).

Explicitly **out of scope** for v1: any game other than Breakout, multiplayer, online leaderboards, accounts, mobile/touch controls, settings/rebinding UI, save states, localization.

## 2. Stack

- **Language:** TypeScript
- **Build:** Vite (dev server + production bundle)
- **Rendering:** HTML/CSS for shell layout and pixel-art cabinets; Canvas2D for cabinet screens, transitions, and game rendering
- **Input:** Web Gamepad API + DOM keyboard events
- **Audio:** WebAudio (synthesized SFX, no audio assets)
- **Persistence:** `localStorage`
- **Test:** Vitest

No runtime dependencies beyond the browser. Dev dependencies: TypeScript, Vite, Vitest.

## 3. Visual Direction

80s neon arcade. Palette anchors: magenta `#ff2bd6`, cyan `#00f0ff`, yellow `#ffe600`, green `#50fa7b`, deep purple/black backgrounds. Typography: "Press Start 2P" for headings and HUD. CRT scanlines via repeating linear-gradient overlay. Cabinet glow via `box-shadow` neon halos. Particle effects (sparks, brick shatter) drawn with additive composite operation for bloom feel.

## 4. Architecture

### 4.1 Directory Layout

```
src/
├── shell/
│   ├── App.ts                # root state machine: FLOOR / TRANSITION_IN / PLAYING / TRANSITION_OUT / HIGHSCORE_ENTRY
│   ├── carousel/
│   │   ├── Carousel.ts       # focusedIndex, scroll handling, focus animation
│   │   └── carousel.css
│   ├── cabinet/
│   │   ├── Cabinet.ts        # renders one cabinet (HTML/CSS body + inner <canvas> screen)
│   │   ├── cabinet.css
│   │   └── thumbnails.ts     # static thumbnail fallbacks for unfocused cabinets
│   ├── transitions/
│   │   ├── CrtPowerOn.ts     # FLOOR → PLAYING transition
│   │   └── ScanlineWipe.ts   # PLAYING → FLOOR transition
│   ├── highscore-entry/
│   │   └── InitialsEntry.ts  # arrow-key/gamepad letter selector
│   └── styles/
│       ├── tokens.css        # palette + neon glow tokens
│       └── global.css
├── runtime/
│   ├── GameModule.ts         # GameModule, GameInstance, AttractHandle interfaces
│   ├── GameHost.ts           # owns canvas + RAF loop while a game is mounted
│   └── Services.ts           # Services interface + concrete impl bound to shell
├── input/
│   ├── InputManager.ts       # keyboard + gamepad → InputFrame each tick
│   └── bindings.ts           # default key/button mappings
├── audio/
│   └── ChiptuneAudio.ts      # synth SFX (blip, bounce, break, gameover) + ambient hum
├── persistence/
│   └── HighScores.ts         # localStorage-backed top-N per game
├── games/
│   └── breakout/
│       ├── index.ts          # default-exports GameModule
│       ├── attract.ts        # attract-mode loop for cabinet screen
│       ├── entities.ts       # paddle, ball, brick types
│       ├── physics.ts        # pure collision + reflection (testable)
│       ├── particles.ts      # spark/burst emitter
│       └── level.ts          # brick layout + level progression
└── main.ts                   # entry: boots Vite, mounts App into #app
```

### 4.2 Runtime State Machine

```
                   Start pressed on focused cabinet
        FLOOR ─────────────────────────────────────► TRANSITION_IN
          ▲                                                │
          │                                                ▼
   TRANSITION_OUT                                       PLAYING
          ▲                                                │
          │                                  Quit / GameOver
          └────── HIGHSCORE_ENTRY ◄──────── (if score qualifies)
                  (skipped otherwise)
```

- `FLOOR` — carousel active; ambient hum on; selected cabinet's `attract()` running.
- `TRANSITION_IN` — `CrtPowerOn` plays (~600 ms); ambient ducks; game module is loaded and `mount()`ed; on completion → `PLAYING`.
- `PLAYING` — game loop drives `tick`/`render`; pause on `start` alone; force-quit on `start+select`. Game emits `services.exit('quit'|'gameover', finalScore)` to leave.
- `HIGHSCORE_ENTRY` — only if `finalScore` ≥ lowest top-10 entry for that game. Initials selector → `HighScores.submit`.
- `TRANSITION_OUT` — `ScanlineWipe` plays (~400 ms); game `teardown()`ed; on completion → `FLOOR`.

### 4.3 Game Contract (`runtime/GameModule.ts`)

```ts
export interface GameMeta {
  id: string;                 // 'breakout'
  title: string;              // 'BREAKOUT'
  paletteHint?: string[];     // optional accent colors for cabinet
}

export interface InputFrame {
  axis: { x: number; y: number };  // -1..1 (analog or d-pad normalized)
  pressed: ReadonlySet<Action>;    // edge-triggered (this frame only)
  held: ReadonlySet<Action>;       // continuous
}
export type Action = 'left' | 'right' | 'up' | 'down'
                   | 'a' | 'b' | 'start' | 'select';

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
  vibrate?(pattern: number[]): void;     // present iff a gamepad is connected with rumble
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

**Invariants enforced by the contract:**
- The game touches no global state. All side effects flow through `services` or its host canvas.
- The game never loads its own assets from disk (Breakout is procedural pixel art); future games that need assets will receive an `assets` service in a follow-on spec.
- The host owns the RAF loop. The game does not call `requestAnimationFrame` itself.

### 4.4 Components

**Carousel (`shell/carousel/Carousel.ts`)**
- State: `focusedIndex: number`, `cabinets: Cabinet[]`.
- Layout: horizontal flex, focused cabinet centered via `transform: translateX()`. Focused scaled `1.05`, neighbors `0.85`, far cabinets `0.7` and dimmed.
- Input: `left`/`right` (held with 180 ms repeat) shifts focus by ±1, wrapping. `start` triggers shell to begin transition into focused cabinet's game (no-op for locked cabinets, plays a denied-blip).
- Focus changes animate over 220 ms ease-out via CSS transition on `transform` and `opacity`.

**Cabinet (`shell/cabinet/Cabinet.ts`)**
- HTML/CSS pixel-art body with a marquee strip (game title in neon) and an inner `<canvas>` for the screen.
- When focused: the screen runs `gameModule.attract()` if defined, else shows the static thumbnail.
- When unfocused: static thumbnail only (cheap; no per-frame work).
- Locked cabinets render greyscale with a "COMING SOON" diagonal banner over the marquee.

**Transitions (`shell/transitions/`)**
- `CrtPowerOn` — full-screen overlay canvas. Vertical squish from full height down to a 2 px bright line, hold 80 ms, expand back to full while bloom fades. ~600 ms total.
- `ScanlineWipe` — horizontal scanlines sweep top-to-bottom revealing the floor underneath, with a brief static-noise frame at the midpoint. ~400 ms total.
- Both implemented as classes with `.play(): Promise<void>`. App awaits then transitions state.

**InputManager (`input/InputManager.ts`)**
- Single source of truth. Polled once per RAF tick by `App`.
- Reads `navigator.getGamepads()` for connected pads (uses `gamepad-1` if multiple, no multiplayer in v1). Reads its own keyboard state, updated by `keydown`/`keyup` listeners.
- Produces a fresh `InputFrame` each tick: `axis` is the dominant of (analog-stick deadzoned 0.15, d-pad, arrow keys) — last two are converted to ±1; `pressed` is the set of actions newly active this tick; `held` is the current set.
- Default bindings (`bindings.ts`): arrows/`WASD` → directional, `Z`/`Space` → `a`, `X` → `b`, `Enter` → `start`, `Shift` → `select`. Standard gamepad mapping per Web Gamepad API spec: face buttons 0/1 → `a`/`b`, 8/9 → `select`/`start`, d-pad 12-15, left stick axes 0/1.
- Emits `gamepad:connected` / `gamepad:disconnected` events; shell flashes a "PLAYER 1 READY" banner on connect.

**ChiptuneAudio (`audio/ChiptuneAudio.ts`)**
- One shared `AudioContext`, suspended until first user gesture (any keydown/click/buttondown).
- `play(sfx)` — looks up a small recipe (oscillator type, frequency envelope, gain envelope) and schedules nodes; auto-disconnect on envelope end.
- SFX set for v1: `nav-blip`, `nav-deny`, `start-game`, `paddle-bounce`, `wall-bounce`, `brick-break`, `life-lost`, `gameover`, `highscore`.
- `ambient('floor-hum', true)` starts a low-pass-filtered noise loop with a slow LFO on its filter cutoff. Ducked by 12 dB during `PLAYING`.

**HighScores (`persistence/HighScores.ts`)**
- Key: `arcade.scores.<gameId>`. Value: JSON array of `{ score, initials, at }` sorted descending, length ≤ 10.
- API: `get(gameId)`, `qualifies(gameId, score)`, `submit(gameId, score, initials)`.
- Falls back to in-memory store if `localStorage` writes throw (private mode quota); shell shows a "SCORES NOT SAVED" toast that session.

**InitialsEntry (`shell/highscore-entry/InitialsEntry.ts`)**
- Three glyph slots A–Z plus space. Up/down cycles the active slot's letter, left/right moves between slots, `start` confirms.
- 12 s idle timeout auto-submits as `AAA`.

### 4.5 Breakout (v1 reference game)

- Playfield: 320 × 240 logical, scaled to fit the host canvas with letterbox.
- Paddle: bottom of playfield, 48 × 6 px, controlled by `axis.x` (continuous when analog stick) or `held` left/right (constant speed).
- Ball: 4 × 4 px, starts attached to paddle; `pressed.has('a')` launches at random angle within ±60° of vertical.
- Bricks: 8 columns × 6 rows. Top two rows magenta (50 pts), middle two yellow (30 pts), bottom two cyan (10 pts). Standard rect/AABB collision; hit reflects ball based on contact face.
- Particles: 6–10 sparks per brick break, gravity + fade. Additive composite for bloom.
- Lives: start with 3. Ball below playfield → `life-lost` SFX, screen-shake 200 ms, respawn paddle-attached. Lives = 0 → `services.exit('gameover', score)`.
- Level clear (all bricks gone): brief "LEVEL CLEAR" flash, ball speed +5%, regenerate brick grid, continue.
- `attract()`: deterministic AI paddle that perfectly tracks ball.x; runs continuously while focused.

Pure logic (collision, reflection, brick-grid clear-detection, scoring) lives in `physics.ts` and `level.ts` as pure functions, unit-tested with Vitest.

## 5. Data Flow (one frame)

1. `App` advances RAF tick. Computes `dt`.
2. `inputManager.poll()` → fresh `InputFrame`.
3. **If `FLOOR`:** carousel handles input (left/right scroll, start enters game). The focused cabinet's `attract()` ticks.
4. **If `TRANSITION_IN` / `TRANSITION_OUT`:** transition.tick(dt); input ignored.
5. **If `PLAYING`:** shell intercepts `start+select` (force-quit) and lone `start` (pause toggle). All other input is forwarded to `gameInstance.tick(dt, input)`. Then `gameInstance.render(ctx)`.
6. **If `HIGHSCORE_ENTRY`:** initials selector handles input.

The game communicates back **only** via `services.exit(reason, finalScore)`. There is no observer/event bus the game can emit on.

## 6. Error Handling

We handle exactly these failure modes — nothing else.

| Failure | Behavior |
|---|---|
| Game module fails to import or `mount()` throws | Catch, log, mark cabinet as crashed for the session, render "OUT OF ORDER" overlay, return to FLOOR. |
| Game `tick`/`render` throws | Catch once, run `teardown`, return to FLOOR with the same overlay. |
| `localStorage` unavailable / quota | `HighScores` falls back to in-memory; one-time toast: "SCORES NOT SAVED". |
| `AudioContext` blocked (autoplay policy) | SFX silently skipped until the first user gesture wakes it. |
| No gamepad / mid-game disconnect | Keyboard works identically. Connect/disconnect logged; banner shown on connect. |

Internal invariants (e.g. ball physics, brick grid bounds) are trusted — failures throw loudly in dev so we catch them early. No defensive try/catch around game logic.

## 7. Testing Strategy

**Vitest unit tests** for pure / DOM-free units:

- `input/InputManager.test.ts` — synthesize keyboard events and a fake `getGamepads()`; assert `InputFrame` shape across consecutive ticks, edge-trigger correctness, deadzone.
- `persistence/HighScores.test.ts` — top-10 insertion, eviction, persistence round-trip via a `localStorage` mock; in-memory fallback when writes throw.
- `games/breakout/physics.test.ts` — wall, paddle, and brick reflection cases; corner cases (corner hit, simultaneous wall+brick).
- `games/breakout/level.test.ts` — full-clear detection, brick-grid construction.
- `runtime/GameHost.test.ts` — lifecycle: mount → tick → teardown ordering; ensures `teardown` runs even if `tick` throws.

**No tests** for: canvas pixel output, transition visuals, audio output, carousel CSS animation. These are verified manually with `vite dev` against a checklist included in the spec:

- Carousel scrolls smoothly with keyboard repeat.
- Gamepad connect mid-floor flashes the banner; navigation works via stick and d-pad.
- CrtPowerOn looks like a CRT powering on (squish → bright line → expand).
- ScanlineWipe reveals the floor cleanly with a noise blip mid-wipe.
- Breakout brick break produces a particle burst; `services.audio.play('brick-break')` fires.
- Game-over with qualifying score shows initials entry; entered initials persist after reload.
- Force-quit (`start+select`) returns to floor and the cabinet's attract resumes.

## 8. Milestones (for the implementation plan)

1. Vite + TS skeleton; palette tokens; "Press Start 2P" font wired up.
2. Cabinet renderer (one cabinet, static).
3. Carousel: 5 cabinets, focus animation, keyboard navigation, wrap.
4. Transitions: CrtPowerOn + ScanlineWipe playing in a sandbox page.
5. InputManager: keyboard + gamepad merged into `InputFrame`; tested.
6. Runtime: `GameModule` interface, `GameHost`, `Services`, lifecycle proven with a stub game.
7. Breakout core: paddle, ball, bricks, scoring, lives, level clear.
8. Breakout polish: particles, screen shake, attract-mode wired into the focused cabinet's screen.
9. ChiptuneAudio: full SFX set + ambient floor hum + ducking.
10. HighScores + InitialsEntry; full game-over flow.
11. Polish pass: scanline overlay, glow shadows, transition pacing, manual checklist run.

## 9. Decisions Log

- **Slicing:** Shell + 1 reference game (chosen over shell-only or megaspec). Each future game becomes its own small spec implementing `GameModule`.
- **Aesthetic:** 80s neon arcade.
- **Browse UX:** Arcade-floor carousel of pixel-art cabinets.
- **Reference game:** Breakout.
- **Stack:** Vanilla TypeScript + Canvas2D + Vite (chosen over PixiJS or a UI framework).
- **In scope for v1:** chiptune audio, persistent high scores, attract-mode demo on focused cabinet, placeholder cabinets for future games.
