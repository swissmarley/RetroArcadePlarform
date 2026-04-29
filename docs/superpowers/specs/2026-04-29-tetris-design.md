# Tetris Cabinet — Design

**Date:** 2026-04-29
**Scope:** Add a playable Tetris game module to the retro arcade platform, registered as the `tetris` cabinet. Style: middle-ground (7-bag + ghost piece + 1-piece preview, simple rotation with baby kicks, no hold).

## Goals

- Self-contained `GameModule` matching the established Breakout pattern (`src/games/breakout/`).
- Plays well with existing controls, audio, scoring, and high-score flow.
- Attract mode in the cabinet thumbnail when focused.

## Non-Goals (YAGNI)

- Hold piece, full SRS rotation/kick tables, T-spin detection.
- Multi-piece next-queue preview.
- Back-to-back / combo bonuses.
- Marathon vs sprint modes; just one endless mode.

## Controls

Maps onto the platform's `Action` set:

| Action | Effect |
| --- | --- |
| `left` / `right` | Shift piece one column (with DAS-like repeat from `InputManager`). |
| `down` | Soft drop (hold to accelerate). +1 score per cell. |
| `up` | Hard drop — slam to lock position, lock immediately. +2 score per cell. |
| `a` | Rotate clockwise. |
| `b` | Rotate counter-clockwise. |
| `start` | Pause (handled by shell). |
| `select+start` | Quit (handled by shell). |

## Playfield & Rendering

- Logical viewport: **320×240** (matches Breakout, letterboxed by `App` shell).
- Grid: **10 cols × 20 rows**, cell size **10px** → playfield 100×200, centered horizontally with a side panel on the right.
- Top 2 rows act as a hidden spawn buffer; not drawn.
- **Side panel** (right of playfield): `NEXT` preview (1 piece, 4×4 box), `SCORE`, `LEVEL`, `LINES`.
- **Ghost piece**: same shape as active piece, drawn at lock position with reduced alpha (~0.25), outline only.
- **Palette** (per piece kind): I=`#00f0ff`, O=`#ffe600`, T=`#ff2bd6`, S=`#50fa7b`, Z=`#ff5577`, J=`#5577ff`, L=`#ffaa33`.
- HUD font: `8px "Press Start 2P"`, neon-cyan / yellow per existing convention.
- Pause overlay handled by shell, not game.

## Game Model

```ts
type PieceKind = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';
type Cell = PieceKind | null;
type Piece = { kind: PieceKind; rot: 0 | 1 | 2 | 3; x: number; y: number };

board: Cell[][]   // 20 rows × 10 cols (top-left origin, row 0 hidden buffer)
active: Piece
next: PieceKind
bag: PieceKind[]  // 7-bag, refilled when empty
score, lines, level: number
phase: 'spawning' | 'falling' | 'locking' | 'clearing' | 'over'
gravityMs: number          // ms per row of natural gravity
gravityAccum: number       // ms accumulator
softDropping: boolean
lockTimer: number          // ms remaining until lock (0 if not in locking)
lockResets: number         // capped at 15
clearingRows: number[]     // set during 'clearing' phase
clearingTimer: number      // ms
```

### Pieces table

Pre-computed `SHAPES[kind][rot] = Array<[dx, dy]>` of 4 cell offsets. Standard Tetris orientations.

### 7-bag randomizer

```
if bag.length === 0: bag = shuffle(['I','O','T','S','Z','J','L'])
next = bag.pop()
```

### Rotation

Try the new rotation. If it collides:
1. Try shifting +1 column.
2. Try shifting -1 column.
3. (For `I`-piece only:) try ±2 columns.
4. If all fail, reject the rotation.

### Gravity & lock

- `gravityMs(level) = max(50, 800 - (level - 1) * 70)`.
- Soft drop multiplier: 20×.
- On natural / soft / shift: if piece would collide one row below, enter `locking`. `lockTimer = 500`.
- Successful move or rotation while `locking` resets `lockTimer = 500`, increments `lockResets`. When `lockResets >= 15`, force lock immediately on next tick.
- `up` (hard drop): step down until collision, lock immediately, award +2 per cell traveled.

### Line clear

After lock, scan board for full rows. If any:
- `phase = 'clearing'`, `clearingRows = [...]`, `clearingTimer = 350ms`.
- During render, flash those rows (alternating white / piece color).
- On timer expiry: splice rows out, prepend empty rows on top, update score/lines/level, then `phase = 'spawning'`.

### Scoring

| Lines cleared | Base points |
| --- | --- |
| 1 | 100 |
| 2 | 300 |
| 3 | 500 |
| 4 (tetris) | 800 |

Multiplied by current `level`. Soft drop +1/cell, hard drop +2/cell.

### Level

`level = 1 + floor(lines / 10)`. Recompute on each line clear.

### Game over

In `spawning`, if the new piece collides with existing blocks at spawn position, `phase = 'over'` and call `services.exit('gameover', score)`. The shell handles high-score entry.

## Audio

Reuses existing `SfxName` where sensible; adds one new entry.

| Event | SFX |
| --- | --- |
| Piece move / rotate | `paddle-bounce` (light blip) |
| Piece lock | `wall-bounce` |
| Line clear (1–3) | `brick-break` |
| Tetris (4-line) | **`tetris-clear`** (new) |
| First spawn / start | `start-game` |
| Game over | `gameover` |

`SfxName` in `src/runtime/GameModule.ts` gains `'tetris-clear'`. `ChiptuneAudio` gets a new sound — short ascending arpeggio.

## Attract Mode

Deterministic loop (no RNG) for ~10s:
- Fixed sequence of ~12 pieces fed via a scripted bag.
- Auto-mover: a tiny solver-ish routine that picks a target column for each piece from a hard-coded array, then drops.
- After ~12 pieces or end of script, board resets and loop restarts.

Same render path as the live game (board, piece, ghost), no HUD.

## File Layout

```
src/games/tetris/
  index.ts          # GameModule export, TetrisInstance class (orchestration)
  pieces.ts         # SHAPES table, colors, bag randomizer, kind/rot helpers
  board.ts          # collision check, lock, find-full-rows, clear-rows, ghost-y
  render.ts         # drawBoard, drawPiece, drawGhost, drawSidePanel
  attract.ts        # makeAttract(canvas) -> AttractHandle (scripted loop)
tests/games/tetris/
  pieces.test.ts    # bag yields all 7, rotation tables well-formed
  board.test.ts     # collision, lock writes cells, line-clear collapses,
                    # ghost-y matches drop position, top-out detection
```

## Shell Wiring

- `src/shell/App.ts`:
  - `import tetris from '../games/tetris/index.js';`
  - Add to `GAMES` map.
  - Flip `tetris` cabinet `locked: false` in `SPECS`.
- `src/shell/cabinet/thumbnails.ts`: add `tetris` thumbnail — a few stacked blocks in piece colors.

## Tests (TDD targets)

- **`pieces.test.ts`**
  - `nextFromBag` over 14 pulls returns each piece exactly twice.
  - Each `SHAPES[kind][rot]` has exactly 4 offsets.
  - Rotating O-piece is a no-op (same cells).
- **`board.test.ts`**
  - `collides(board, piece)` — true for out-of-bounds and overlap with locked cells; false otherwise.
  - `lockPiece` — writes the piece's 4 cells with its color.
  - `findFullRows` returns indices of completely-filled rows.
  - `clearRows` removes given rows, prepends empties, preserves column order above.
  - `ghostY` returns the lowest valid Y for the active piece.
  - Spawn-collision detection (top-out scenario).

Render and orchestration are not unit-tested; they're exercised manually via the cabinet.

## Risks / Open Items

- The arpeggio for `tetris-clear` should be short (<400ms) so it doesn't bleed into the next piece spawn.
- `InputManager` repeat behavior for `left/right` should already feel right (it's tuned for carousel nav). If it feels too slow during play, we may pass through `held` directly with a manual DAS in `TetrisInstance`. Decide during play-test.
