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
