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
