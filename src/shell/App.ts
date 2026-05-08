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
import tetris from '../games/tetris/index.js';
import pong from '../games/pong/index.js';
import snake from '../games/snake/index.js';
import invaders from '../games/invaders/index.js';
import pacman from '../games/pacman/index.js';
import donkeykong from '../games/donkeykong/index.js';
import paperboy from '../games/paperboy/index.js';
import frogger from '../games/frogger/index.js';
import mario from '../games/mario/index.js';
import flipper from '../games/flipper/index.js';

const SPECS: CabinetSpec[] = [
  { id: 'snake',     title: 'SNAKE',     locked: false },
  { id: 'pong',      title: 'PONG',      locked: false },
  { id: 'breakout',  title: 'BREAKOUT',  locked: false },
  { id: 'tetris',    title: 'TETRIS',    locked: false },
  { id: 'invaders',  title: 'INVADERS',  locked: false },
  { id: 'pacman',      title: 'PACMAN',      locked: false },
  { id: 'frogger',     title: 'FROGGER',     locked: false },
  { id: 'donkeykong',  title: 'DONKEY KONG', locked: false },
  { id: 'mario',       title: 'SUPER MARIO', locked: false },
  { id: 'paperboy',    title: 'PAPERBOY',    locked: false },
  { id: 'flipper',     title: 'FLIPPER',     locked: false },
];

const GAMES: Record<string, GameModule> = {
  breakout,
  tetris,
  pong,
  snake,
  invaders,
  pacman,
  donkeykong,
  paperboy,
  frogger,
  mario,
  flipper,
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
  private gamePaused = false;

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
          this.gamePaused = false;
          void this.transitionToFloor();
          break;
        }
        if (input.pressed.has('start') && !input.held.has('select')) {
          this.gamePaused = !this.gamePaused;
          if (this.gamePaused) this.gameHost.pause();
          else this.gameHost.resume();
        }
        if (!this.gamePaused) {
          this.gameHost.frame(dt, input);
        }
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
    this.gamePaused = false;
    this.phase = { kind: 'PLAYING', gameId: spec.id };
  }

  private onGameExit(gameId: string, reason: 'quit' | 'gameover', finalScore?: number): void {
    this.gamePaused = false;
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
