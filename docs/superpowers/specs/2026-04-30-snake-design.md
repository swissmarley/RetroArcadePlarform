# Snake Cabinet — Design

**Date:** 2026-04-30
**Status:** approved (brainstorm), awaiting plan
**Scope:** Add Snake as a fully-playable cabinet alongside Breakout and Tetris on the retro arcade platform.

## 1. Goals

A modern-arcade Snake with retro presentation: classic 4-direction grid snake with fixed walls, per-level static obstacles, five collectible power-ups, and apple-count-based level progression. Visual and audio language matches the existing cabinets (chunky pixels, neon palette, CRT scanlines, chiptune SFX).

Out of scope: multiplayer, varying board sizes per level, configurable speed/difficulty, gamepad rumble patterns specific to snake.

## 2. Architecture

New module at `src/games/snake/`, following the Tetris/Breakout pattern.

```
src/games/snake/
├── index.ts       # SnakeInstance + GameModule export
├── board.ts       # grid, snake state, movement, collision (pure, testable)
├── levels.ts      # obstacle layouts, level-up logic
├── powerups.ts    # power-up types, spawn logic, active-effect state
├── render.ts      # Canvas2D draw (board, snake, apple, power-ups, HUD)
└── attract.ts     # scripted demo loop for cabinet screen
```

Registered in `src/shell/App.ts` by importing `snake` and adding it to `GAMES`. The existing
`{ id: 'snake', locked: true }` cabinet spec flips to `locked: false`.

## 3. Core Model

- **Grid:** 24 cols × 16 rows of square cells (3:2 aspect matches cabinet screen).
- **Snake:** `Segment[]` of `{x, y}`, head first; `direction: 'up' | 'down' | 'left' | 'right'`;
  `pendingDir` queued from input and applied at the next tick step (prevents 180° reversal mid-frame).
- **Tick model:** logic step on a fixed grid-step interval (`stepMs`), independent of render frames.
  `stepMs` starts at 140 ms at level 1 and shrinks ~8% per level, floor 60 ms.
- **Apple:** single pellet on a random empty cell, respawned immediately on consume.
- **Obstacles:** static blocked cells declared per level layout.
- **Death:** head enters a wall, obstacle, or own segment. Self-collision is exempt while the
  `phase` power-up is active.

## 4. Levels

- Per-level layouts in `levels.ts` as ASCII grids (`#` = obstacle, `.` = empty), one entry per level
  for levels 1–10, hand-authored for difficulty curve and safe-spawn corridors.
- **Advance:** every 10 apples eaten → next level. Triggers a 600 ms "LEVEL N" flash overlay,
  layout swap, and `stepMs` recalculation. The snake itself is preserved across the transition.
  If the new layout would overlap the snake, the snake is re-spawned as a 3-segment in a clear cell
  (this is a fallback; layouts are authored to make this rare).
- **Beyond level 10:** layouts cycle, but `stepMs` continues decreasing in smaller increments
  (still floored at 60 ms).

## 5. Power-Ups

Defined in `powerups.ts`. Five types with distinct visual glyphs and effects.

| Type     | Effect                                              | Duration              |
|----------|-----------------------------------------------------|-----------------------|
| `golden` | Next pellet eaten counts as 5× score                | until next apple      |
| `slow`   | `stepMs *= 2`                                       | 5 s                   |
| `shrink` | Removes last 5 tail segments immediately            | instant               |
| `phase`  | Self-collision disabled (walls/obstacles still kill)| 3 s                   |
| `boost`  | `stepMs *= 0.6`; pellets eaten while active = 2×    | 4 s                   |

**Spawn rules:**

- After every 3rd apple eaten, roll a 60% chance to spawn a power-up on a random empty cell
  with equal weight across the five types.
- Only one power-up may exist on the board at a time.
- A spawned power-up despawns after 8 s if uncollected.
- `golden` × `boost` stack multiplicatively (10× on that pellet).
- Re-pickup of an active timed effect refreshes its timer.

## 6. Scoring

- Pellet base: `10 × level`.
- Multipliers stack: `golden` (5×) and active `boost` (2×).
- No combo system, no time bonus.
- Death sends the final score to the shell via `services.exit('gameover', score)`. The shell handles
  high-score qualification and initials entry as it does for Breakout/Tetris.

## 7. Input

Maps to the existing `InputFrame` actions:

- `up` / `down` / `left` / `right` → set `pendingDir`. Rejected if the new direction would reverse
  into the immediate next segment.
- `start` (during play) → pause toggle (handled by shell, same as Tetris).
- `select` → quit (handled by shell).
- `a` / `b` are unused.

DAS-style auto-repeat is not needed: the snake moves on tick rate, not per keypress.

## 8. Render & Audio

**Render:**

- Cell size ~22 px. Snake body magenta `#ff2bd6`; head slightly brighter with two eye dots; apple
  cyan `#00f0ff`; power-ups colored per the table above; obstacles rendered as dark-purple brick
  cells.
- Side HUD shows SCORE, LEVEL, APPLES eaten, and an active-effect bar with icons and a shrinking
  timer fill for each timed effect.
- Reuses the global scanline/glow overlay from the shell.

**Audio (existing `SfxName`s only — no new sound assets):**

- `paddle-bounce` — direction change
- `brick-break` — apple eaten
- `tetris-clear` — power-up picked up
- `wall-bounce` — level-up flash
- `gameover` — death
- `start-game` — on mount

## 9. Attract Mode

`attract.ts` runs a scripted snake that follows a fixed path eating apples on a fixed seed. No
power-ups appear in attract mode to keep it readable at thumbnail size. Mirrors the structure of
the existing `tetris/attract.ts`.

## 10. Testing

Vitest unit tests on the pure modules:

- `board.test.ts` — movement, wall/obstacle/self collision, reverse-into-self rejection, apple
  spawn never lands on snake or obstacle.
- `levels.test.ts` — ASCII layout parsing, level-up advance threshold, `stepMs` curve.
- `powerups.test.ts` — effect application, multiplier stacking, timer expiration, despawn timer,
  one-at-a-time invariant.

No unit tests for `render.ts`, `attract.ts`, or `index.ts` glue — consistent with how Breakout and
Tetris are tested in the existing codebase.
