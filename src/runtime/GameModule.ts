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
