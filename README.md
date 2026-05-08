# Retro Arcade Platform

A browser-based retro arcade built with TypeScript, Vite, and the Canvas 2D API. A single shell hosts multiple self-contained game modules behind a common runtime, input, audio, and high-score layer — pick a cabinet from the carousel and play.

## Games

- Breakout
- Donkey Kong
- Flipper (pinball)
- Frogger
- Space Invaders
- Mario
- Pac-Man
- Paperboy
- Pong
- Snake
- Tetris

## Stack

- **TypeScript** (strict) + **Vite** for dev/build
- **Canvas 2D** rendering, fixed-timestep game loop
- **WebAudio** chiptune synth (no audio assets)
- **Vitest** + jsdom for unit tests
- Zero runtime dependencies

## Architecture

```
src/
├── main.ts              # Entry point
├── shell/               # App shell, cabinet carousel, transitions, high-score entry
├── runtime/             # GameHost, GameModule contract, shared services
├── input/               # Keyboard/gamepad input manager and bindings
├── audio/               # ChiptuneAudio synth
├── persistence/         # HighScores (localStorage)
├── styles/              # Design tokens and global CSS
└── games/<name>/        # One folder per game, implements the GameModule contract
```

Every game implements the same `GameModule` interface (init / update / render / teardown) and is mounted by `GameHost`. Shared services — input, audio, high scores — are injected, so games stay isolated and individually testable.

## Getting started

```bash
npm install
npm run dev          # http://localhost:5173
```

### Other scripts

```bash
npm run build        # type-check + production build to dist/
npm run preview      # serve the production build
npm test             # run vitest once
npm run test:watch   # vitest in watch mode
npm run typecheck    # tsc --noEmit
```

Requires Node 18+.

## Controls

Keyboard by default; gamepads are picked up automatically. Each cabinet shows its own bindings on the attract screen.

## Project layout for a game

```
src/games/<name>/
├── index.ts        # GameModule export — init/update/render/teardown
├── entities.ts     # Game entities and state
├── render.ts       # Canvas drawing
├── attract.ts      # Attract / demo mode
└── ...             # Game-specific modules (physics, level, sprites, etc.)
```

Tests live under `tests/games/<name>/`.

## License

Unlicensed — personal project.
