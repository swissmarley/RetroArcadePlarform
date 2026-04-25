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
