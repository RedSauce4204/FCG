/* ===========================================================
   input.js — unified input for keyboard (P1 + P2) and touch (P1).
   Exposes per-player action state + edge (just-pressed) detection.
   =========================================================== */
(function () {
  "use strict";
  const FCG = (window.FCG = window.FCG || {});

  const ACTIONS = ["left", "right", "up", "down", "punch", "kick", "skill", "block", "super", "pause", "confirm", "back"];

  function blankState() {
    const s = {};
    ACTIONS.forEach((a) => (s[a] = false));
    return s;
  }

  // Default keyboard maps.
  const P1_KEYS = {
    KeyA: "left", KeyD: "right", KeyW: "up", KeyS: "down",
    KeyJ: "punch", KeyK: "kick", KeyL: "skill", Semicolon: "block",
    KeyU: "super",
  };
  const P2_KEYS = {
    ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
    Numpad1: "punch", Numpad2: "kick", Numpad3: "skill", Numpad0: "block",
    Numpad5: "super",
  };
  // Global / menu keys
  const GLOBAL_KEYS = {
    Enter: "confirm", Space: "confirm", Escape: "back", KeyP: "pause",
  };

  class InputManager {
    constructor() {
      this.cur = [blankState(), blankState()];
      this.prev = [blankState(), blankState()];
      this.global = { confirm: false, back: false, pause: false };
      this.globalPrev = { confirm: false, back: false, pause: false };
      this.touchActive = false;
      this._bound = false;
    }

    bind() {
      if (this._bound) return;
      this._bound = true;
      window.addEventListener("keydown", (e) => this._key(e, true), { passive: false });
      window.addEventListener("keyup", (e) => this._key(e, false), { passive: false });
      this._bindTouch();
      // Detect a touch device to auto-show controls
      window.addEventListener("touchstart", () => { this.touchActive = true; }, { once: true, passive: true });
    }

    _key(e, down) {
      const code = e.code;
      let handled = false;
      if (P1_KEYS[code]) { this.cur[0][P1_KEYS[code]] = down; handled = true; }
      if (P2_KEYS[code]) { this.cur[1][P2_KEYS[code]] = down; handled = true; }
      if (GLOBAL_KEYS[code]) {
        const g = GLOBAL_KEYS[code];
        if (g === "pause") this.cur[0].pause = down;
        else this.global[g] = down;
        // Enter/Space also confirm for P1
        if (g === "confirm") this.cur[0].confirm = down;
        if (g === "back") this.cur[0].back = down;
        handled = true;
      }
      if (handled && (code === "Space" || code.startsWith("Arrow"))) e.preventDefault();
    }

    _bindTouch() {
      const btns = document.querySelectorAll("[data-act]");
      btns.forEach((btn) => {
        const act = btn.getAttribute("data-act");
        const press = (on) => (ev) => {
          ev.preventDefault();
          this.touchActive = true;
          if (act === "pause") { if (on) this.cur[0].pause = true; return; }
          // Map confirm: touch buttons confirm menus too via punch/skill handled in game
          this.cur[0][act] = on;
          if (on) btn.classList.add("held"); else btn.classList.remove("held");
        };
        btn.addEventListener("touchstart", press(true), { passive: false });
        btn.addEventListener("touchend", press(false), { passive: false });
        btn.addEventListener("touchcancel", press(false), { passive: false });
        // Mouse fallback for desktop testing of touch UI
        btn.addEventListener("mousedown", press(true));
        btn.addEventListener("mouseup", press(false));
        btn.addEventListener("mouseleave", (ev) => { if (this.cur[0][act]) press(false)(ev); });
      });
    }

    // Call once per frame AFTER reading edges for the frame.
    postUpdate() {
      for (let p = 0; p < 2; p++) {
        for (const a of ACTIONS) this.prev[p][a] = this.cur[p][a];
      }
      this.globalPrev = { ...this.global };
      // pause is edge-consumed; auto-release after a frame for touch tap
      // (handled by game consuming the edge)
    }

    state(player) { return this.cur[player]; }

    // just-pressed this frame
    pressed(player, action) {
      return this.cur[player][action] && !this.prev[player][action];
    }
    released(player, action) {
      return !this.cur[player][action] && this.prev[player][action];
    }
    held(player, action) { return this.cur[player][action]; }

    // Menu confirm: P1 punch/skill/confirm; back: block/back
    menuConfirm() {
      return this.pressed(0, "confirm") || this.pressed(0, "punch") || this.pressed(0, "skill") || this.pressed(0, "kick");
    }
    menuBack() { return this.pressed(0, "back") || this.pressed(0, "block"); }

    consumePause() {
      const v = this.pressed(0, "pause");
      if (v) this.cur[0].pause = false; // consume tap
      return v;
    }
  }

  FCG.Input = new InputManager();
})();
