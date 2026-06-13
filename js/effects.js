/* ===========================================================
   effects.js — particles, hit sparks, floating text, screen shake,
   speed lines and slow-motion timer.
   =========================================================== */
(function () {
  "use strict";
  const FCG = (window.FCG = window.FCG || {});

  class Effects {
    constructor() {
      this.parts = [];
      this.texts = [];
      this.shake = 0;
      this.flash = 0;
      this.flashColor = "#fff";
      this.timeScale = 1;     // for slow-mo
      this._slowT = 0;
    }

    reset() {
      this.parts.length = 0;
      this.texts.length = 0;
      this.shake = 0;
      this.flash = 0;
      this.timeScale = 1;
      this._slowT = 0;
    }

    addShake(amt) { this.shake = Math.min(22, this.shake + amt); }
    addFlash(amt, color) { this.flash = Math.min(1, this.flash + amt); if (color) this.flashColor = color; }
    slowmo(frames, scale = 0.25) { this._slowT = frames; this.timeScale = scale; }

    burst(x, y, n, opts) {
      opts = opts || {};
      const color = opts.color || "#ffd23f";
      const spd = opts.speed || 6;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = FCG.rand(spd * 0.3, spd);
        this.parts.push({
          x, y,
          vx: Math.cos(a) * s + (opts.vx || 0),
          vy: Math.sin(a) * s + (opts.vy || 0),
          life: FCG.rand(opts.life || 18, (opts.life || 18) + 14),
          maxLife: opts.life || 24,
          size: FCG.rand(opts.size || 3, (opts.size || 3) + 3),
          color,
          grav: opts.grav != null ? opts.grav : 0.15,
          shape: opts.shape || "spark",
        });
      }
    }

    hitSpark(x, y, color, big) {
      this.burst(x, y, big ? 18 : 10, { color: color || "#fff", speed: big ? 9 : 6, life: big ? 22 : 14, size: big ? 4 : 3, grav: 0.05 });
      this.burst(x, y, big ? 8 : 4, { color: "#ffffff", speed: big ? 11 : 7, life: 10, size: 2, grav: 0 });
    }

    dust(x, y) {
      this.burst(x, y, 6, { color: "rgba(220,220,210,0.7)", speed: 2.5, life: 16, size: 5, grav: -0.02, vy: -0.6 });
    }

    ring(x, y, color) {
      this.parts.push({ x, y, vx: 0, vy: 0, life: 16, maxLife: 16, size: 6, color: color || "#fff", grav: 0, shape: "ring" });
    }

    text(x, y, str, opts) {
      opts = opts || {};
      this.texts.push({
        x, y, str,
        vy: opts.vy != null ? opts.vy : -1.1,
        life: opts.life || 50,
        maxLife: opts.life || 50,
        color: opts.color || "#fff",
        size: opts.size || 26,
        font: opts.font,
        scaleIn: opts.scaleIn || false,
      });
    }

    update(dt) {
      // slow-mo timing
      if (this._slowT > 0) {
        this._slowT -= 1;
        if (this._slowT <= 0) this.timeScale = 1;
      }
      this.shake *= 0.86;
      if (this.shake < 0.4) this.shake = 0;
      this.flash *= 0.84;
      if (this.flash < 0.02) this.flash = 0;

      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.grav;
        p.life -= 1;
        if (p.life <= 0) this.parts.splice(i, 1);
      }
      for (let i = this.texts.length - 1; i >= 0; i--) {
        const t = this.texts[i];
        t.y += t.vy;
        t.vy *= 0.96;
        t.life -= 1;
        if (t.life <= 0) this.texts.splice(i, 1);
      }
    }

    draw(ctx) {
      // particles
      for (const p of this.parts) {
        const a = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = a;
        if (p.shape === "ring") {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, (1 - a) * 40 + 6, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
      }
      ctx.globalAlpha = 1;

      // floating text
      for (const t of this.texts) {
        const a = Math.min(1, t.life / 14);
        const grow = t.scaleIn ? FCG.clamp((t.maxLife - t.life) / 6, 0.2, 1) : 1;
        ctx.save();
        ctx.globalAlpha = a;
        FCG.outlineText(ctx, t.str, t.x, t.y, {
          font: (t.font || "900 " + Math.round(t.size * grow) + "px Trebuchet MS"),
          fill: t.color, lw: 5, shadow: 6,
        });
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    drawFlash(ctx) {
      if (this.flash > 0) {
        ctx.save();
        ctx.globalAlpha = this.flash;
        ctx.fillStyle = this.flashColor;
        ctx.fillRect(0, 0, FCG.W, FCG.H);
        ctx.restore();
      }
    }

    shakeOffset() {
      if (this.shake <= 0) return { x: 0, y: 0 };
      return { x: FCG.rand(-this.shake, this.shake), y: FCG.rand(-this.shake, this.shake) };
    }
  }

  FCG.Effects = Effects;
})();
