// ============================================================
// INPUT — teclado, mouse com pointer lock, roda, eventos
// ============================================================

export class Input {
  constructor(domElement) {
    this.el = domElement;
    this.keys = {};
    this.mouse = { dx: 0, dy: 0, left: false, right: false };
    this.wheel = 0;
    this.locked = false;
    this.sensitivity = 1.0;
    this.invertY = false;
    this.onLockChange = null;
    this.onKeyPress = null;    // (code) => void, for UI/game actions
    this.onMouseDown = null;   // (button) => void
    this._justPressed = {};

    document.addEventListener('keydown', (e) => {
      if (e.code === 'Tab') e.preventDefault();
      if (!this.keys[e.code]) this._justPressed[e.code] = true;
      this.keys[e.code] = true;
      if (this.onKeyPress) this.onKeyPress(e.code, e);
    });
    document.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    window.addEventListener('blur', () => { this.keys = {}; this.mouse.left = false; this.mouse.right = false; });

    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.mouse.dx += e.movementX || 0;
      this.mouse.dy += e.movementY || 0;
    });
    document.addEventListener('mousedown', (e) => {
      if (!this.locked) return;
      if (e.button === 0) this.mouse.left = true;
      if (e.button === 2) this.mouse.right = true;
      if (this.onMouseDown) this.onMouseDown(e.button);
    });
    document.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.left = false;
      if (e.button === 2) this.mouse.right = false;
    });
    document.addEventListener('contextmenu', (e) => { if (this.locked) e.preventDefault(); });
    document.addEventListener('wheel', (e) => {
      if (!this.locked) return;
      this.wheel += Math.sign(e.deltaY);
    }, { passive: true });

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.el;
      if (!this.locked) { this.mouse.left = false; this.mouse.right = false; }
      if (this.onLockChange) this.onLockChange(this.locked);
    });
  }

  requestLock() {
    this.el.requestPointerLock?.();
  }
  exitLock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  // consumo do delta acumulado (rad)
  consumeLook() {
    const s = 0.0022 * this.sensitivity;
    const dx = this.mouse.dx * s;
    const dy = this.mouse.dy * s * (this.invertY ? -1 : 1);
    this.mouse.dx = 0;
    this.mouse.dy = 0;
    return { dx, dy };
  }

  consumeWheel() {
    const w = this.wheel;
    this.wheel = 0;
    return w;
  }

  pressed(code) {
    if (this._justPressed[code]) {
      this._justPressed[code] = false;
      return true;
    }
    return false;
  }

  // clears "just pressed" at end of frame (unconsumed keys)
  endFrame() {
    this._justPressed = {};
  }

  down(code) { return !!this.keys[code]; }
}
