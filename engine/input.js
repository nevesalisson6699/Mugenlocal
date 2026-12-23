/**
 * MUGEN: BATTLEWORLD — Gerenciador de Entrada (Teclado P1/P2 + Gamepad P1/P2)
 */

const BLOCKED_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
]);

const PRESS_BUFFER_MS = 100;
const BUFFERED_PRESSES = [
  ['light', 'lightPressed'],
  ['heavy', 'heavyPressed'],
  ['special', 'specialPressed'],
  ['super', 'superPressed'],
  ['jump', 'upPressed'],
];

function emptyPlayerState() {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    charge: false,
    light: false,
    block: false,
    heavy: false,
    special: false,
    super: false,
    confirm: false,
    back: false,
    pause: false,
    chargePressed: false,
    lightPressed: false,
    blockPressed: false,
    heavyPressed: false,
    specialPressed: false,
    superPressed: false,
    upPressed: false,
    downPressed: false,
    leftPressed: false,
    rightPressed: false,
    confirmPressed: false,
    backPressed: false,
    pausePressed: false,
    lightPressId: 0,
    heavyPressId: 0,
    specialPressId: 0,
    superPressId: 0,
    jumpPressId: 0,
  };
}

export class InputManager {
  constructor() {
    this.keysDown = new Set();
    this.keysJustPressed = new Set();
    this.prevPadButtons = [new Map(), new Map()];
    this.prevPadDirs = [
      { left: false, right: false, up: false, down: false },
      { left: false, right: false, up: false, down: false },
    ];
    this.onDebugToggle = null;
    this.onUserGesture = null;
    this.pressBuffer = { p1: {}, p2: {} };
    this.nextPressId = 0;

    this._handleKeyDown = (e) => {
      if (this.onUserGesture) this.onUserGesture();
      const tag = e.target && e.target.tagName;
      const isTextInput = tag === 'INPUT' || tag === 'TEXTAREA';

      if (e.code === 'F2') {
        e.preventDefault();
        if (!e.repeat && this.onDebugToggle) this.onDebugToggle();
        return;
      }

      if (!isTextInput && BLOCKED_KEYS.has(e.code)) {
        e.preventDefault();
      }

      if (!e.repeat && !this.keysDown.has(e.code)) {
        this.keysJustPressed.add(e.code);
      }
      this.keysDown.add(e.code);
    };

    this._handleKeyUp = (e) => {
      this.keysDown.delete(e.code);
    };

    this._handleBlur = () => {
      this.keysDown.clear();
      this.keysJustPressed.clear();
    };

    window.addEventListener('keydown', this._handleKeyDown, { passive: false });
    window.addEventListener('keyup', this._handleKeyUp);
    window.addEventListener('blur', this._handleBlur);
  }

  destroy() {
    window.removeEventListener('keydown', this._handleKeyDown);
    window.removeEventListener('keyup', this._handleKeyUp);
    window.removeEventListener('blur', this._handleBlur);
  }

  _hasKey(codes) {
    for (const c of codes) {
      if (this.keysDown.has(c)) return true;
    }
    return false;
  }

  _pressedKey(codes) {
    for (const c of codes) {
      if (this.keysJustPressed.has(c)) return true;
    }
    return false;
  }

  _readGamepad(index) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && pads[index];
    if (!pad || !pad.connected) return null;

    const deadzone = 0.35;
    const ax = pad.axes[0] || 0;
    const ay = pad.axes[1] || 0;
    const btn = (i) => Boolean(pad.buttons[i] && pad.buttons[i].pressed);

    const prevBtn = this.prevPadButtons[index];
    const justBtn = (i) => {
      const curr = btn(i);
      const prev = Boolean(prevBtn.get(i));
      prevBtn.set(i, curr);
      return curr && !prev;
    };

    const left = ax < -deadzone || btn(14);
    const right = ax > deadzone || btn(15);
    const up = ay < -deadzone || btn(12);
    const down = ay > deadzone || btn(13);

    const prevDir = this.prevPadDirs[index];
    const leftPressed = left && !prevDir.left;
    const rightPressed = right && !prevDir.right;
    const upPressed = up && !prevDir.up;
    const downPressed = down && !prevDir.down;
    prevDir.left = left;
    prevDir.right = right;
    prevDir.up = up;
    prevDir.down = down;

    const confirmPressed = justBtn(0);
    const backPressed = justBtn(1);
    const lightPressed = justBtn(2);
    const blockPressed = confirmPressed;
    const heavyPressed = justBtn(3);
    const specialPressed = backPressed;
    const charge = btn(4) || btn(6);
    const chargePressed = justBtn(4) || justBtn(6);
    const superPressed = justBtn(5) || justBtn(7);
    const pausePressed = justBtn(9);

    if (
      this.onUserGesture &&
      (confirmPressed || lightPressed || blockPressed || heavyPressed || specialPressed || superPressed || pausePressed || chargePressed)
    ) {
      this.onUserGesture();
    }

    return {
      left,
      right,
      up,
      down,
      charge,
      light: btn(2),
      block: btn(0),
      heavy: btn(3),
      special: btn(1),
      super: btn(5) || btn(7),
      confirm: btn(0),
      back: btn(1),
      pause: btn(9),
      leftPressed,
      rightPressed,
      upPressed,
      downPressed,
      chargePressed,
      lightPressed,
      blockPressed,
      heavyPressed,
      specialPressed,
      superPressed,
      confirmPressed,
      backPressed,
      pausePressed,
    };
  }

  _mergeGamepad(state, gp) {
    if (!gp) return state;
    for (const k of Object.keys(state)) {
      state[k] = typeof state[k] === 'number'
        ? Math.max(state[k], Number(gp[k]) || 0)
        : Boolean(state[k] || gp[k]);
    }
    return state;
  }

  _latchBufferedPresses(state, player, now) {
    const buffer = this.pressBuffer[player];
    for (const [action, pressedKey] of BUFFERED_PRESSES) {
      if (state[pressedKey]) {
        buffer[action] = {
          id: ++this.nextPressId,
          expiresAt: now + PRESS_BUFFER_MS,
        };
      }

      const press = buffer[action];
      if (press && press.expiresAt > now) {
        state[pressedKey] = true;
        state[`${action}PressId`] = press.id;
      } else {
        delete buffer[action];
        state[`${action}PressId`] = 0;
      }
    }
  }

  captureStep() {
    const p1 = emptyPlayerState();
    p1.left = this._hasKey(['KeyA']);
    p1.right = this._hasKey(['KeyD']);
    p1.up = this._hasKey(['KeyW']);
    p1.down = this._hasKey(['KeyS']);
    p1.charge = this._hasKey(['Space']);
    p1.light = this._hasKey(['KeyJ']);
    p1.block = this._hasKey(['KeyI']);
    p1.heavy = this._hasKey(['KeyK']);
    p1.special = this._hasKey(['KeyL']);
    p1.super = this._hasKey(['KeyP']);
    p1.confirm = this._hasKey(['Enter', 'Space', 'KeyJ']);
    p1.back = this._hasKey(['Escape']);
    // ESC only for keyboard Pause — keeps P 100% dedicated to SUPER
    p1.pause = this._hasKey(['Escape']);

    p1.leftPressed = this._pressedKey(['KeyA']);
    p1.rightPressed = this._pressedKey(['KeyD']);
    p1.upPressed = this._pressedKey(['KeyW']);
    p1.downPressed = this._pressedKey(['KeyS']);
    p1.chargePressed = this._pressedKey(['Space']);
    p1.lightPressed = this._pressedKey(['KeyJ']);
    p1.blockPressed = this._pressedKey(['KeyI']);
    p1.heavyPressed = this._pressedKey(['KeyK']);
    p1.specialPressed = this._pressedKey(['KeyL']);
    p1.superPressed = this._pressedKey(['KeyP']);
    p1.confirmPressed = this._pressedKey(['Enter', 'Space', 'KeyJ']);
    p1.backPressed = this._pressedKey(['Escape']);
    p1.pausePressed = this._pressedKey(['Escape']);

    const p2 = emptyPlayerState();
    p2.left = this._hasKey(['ArrowLeft']);
    p2.right = this._hasKey(['ArrowRight']);
    p2.up = this._hasKey(['ArrowUp']);
    p2.down = this._hasKey(['ArrowDown']);
    p2.charge = this._hasKey(['Numpad0', 'ShiftRight']);
    p2.light = this._hasKey(['Numpad1', 'KeyN']);
    p2.block = this._hasKey(['Numpad2', 'KeyM']);
    p2.heavy = this._hasKey(['Numpad3', 'Comma']);
    p2.special = this._hasKey(['Numpad4', 'Period']);
    p2.super = this._hasKey(['Numpad5', 'Slash']);
    p2.confirm = this._hasKey(['NumpadEnter', 'Numpad1', 'KeyN']);
    p2.back = this._hasKey(['Backspace']);
    p2.pause = false;

    p2.leftPressed = this._pressedKey(['ArrowLeft']);
    p2.rightPressed = this._pressedKey(['ArrowRight']);
    p2.upPressed = this._pressedKey(['ArrowUp']);
    p2.downPressed = this._pressedKey(['ArrowDown']);
    p2.chargePressed = this._pressedKey(['Numpad0', 'ShiftRight']);
    p2.lightPressed = this._pressedKey(['Numpad1', 'KeyN']);
    p2.blockPressed = this._pressedKey(['Numpad2', 'KeyM']);
    p2.heavyPressed = this._pressedKey(['Numpad3', 'Comma']);
    p2.specialPressed = this._pressedKey(['Numpad4', 'Period']);
    p2.superPressed = this._pressedKey(['Numpad5', 'Slash']);
    p2.confirmPressed = this._pressedKey(['NumpadEnter', 'Numpad1', 'KeyN']);
    p2.backPressed = this._pressedKey(['Backspace']);

    this._mergeGamepad(p1, this._readGamepad(0));
    this._mergeGamepad(p2, this._readGamepad(1));
    const now = performance.now();
    this._latchBufferedPresses(p1, 'p1', now);
    this._latchBufferedPresses(p2, 'p2', now);

    const skipPressed =
      this._pressedKey(['Space', 'Enter', 'Escape']) ||
      p1.confirmPressed ||
      p1.pausePressed;

    this.keysJustPressed.clear();
    return { p1, p2, skipPressed };
  }

  captureUI() {
    return this.captureStep();
  }

  getConnectedGamepads() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const list = [];
    for (let i = 0; i < Math.min(pads.length, 4); i++) {
      const p = pads[i];
      if (p && p.connected) {
        list.push({ index: i, id: p.id, buttons: p.buttons.length, axes: p.axes.length });
      }
    }
    return list;
  }
}
