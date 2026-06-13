/* ===========================================================
   ball.js — the shared soccer ball. The ONLY weapon in the game.
   A live physics object: kicked/headed it becomes a projectile.
   =========================================================== */
(function () {
  "use strict";
  const FCG = (window.FCG = window.FCG || {});

  const R = 13;
  const MAXSPD = 30;
  const DANGER_SPEED = 7.5;   // above this, the ball deals damage on contact

  class Ball {
    constructor() { this.reset(FCG.W / 2); }

    reset(x) {
      this.x = x != null ? x : FCG.W / 2;
      this.y = 120;
      this.vx = 0;
      this.vy = 0;
      this.r = R;
      this.curve = 0;        // horizontal acceleration for bend shots
      this.owner = -1;       // last fighter index to strike it (-1 neutral)
      this.ownerTimer = 0;   // frames the owner is immune to their own shot
      this.spin = 0;         // visual rotation
      this.trail = [];
      this.fire = 0;         // 0..1 visual heat when fast & dangerous
      this.super = false;    // super-charged shot (bigger, unblockable-ish)
      this.hitCooldown = 0;  // frames before it can damage again
      this.lastBounceSfx = 0;
      this.homing = null;    // {tx(), ty(), str, time} for super homing shots
    }

    speed() { return Math.hypot(this.vx, this.vy); }
    dangerous() { return this.speed() > DANGER_SPEED && this.hitCooldown <= 0; }

    // Apply a strike. dir = facing (-1/1). opts customizes the skill shot.
    strike(owner, dir, opts) {
      opts = opts || {};
      const power = opts.power || 12;
      this.owner = owner;
      this.ownerTimer = opts.ownerImmune != null ? opts.ownerImmune : 8;
      this.super = !!opts.super;
      this.curve = opts.curve || 0;
      this.hitCooldown = 0;
      this.vx = dir * power;
      this.vy = opts.vy != null ? opts.vy : -2;
      // clamp
      this._cap();
      FCG.Audio.sfx(opts.sfx || "kickball");
    }

    // Generic nudge from a melee hitbox (kick/punch/header touching ball)
    nudge(owner, dir, power, vy, curve) {
      this.owner = owner;
      this.ownerTimer = 6;
      this.super = false;
      this.vx = dir * power;
      this.vy = vy != null ? vy : this.vy * 0.4 - 2;
      this.curve = curve || 0;
      this.hitCooldown = 0;
      this._cap();
    }

    reflect(owner, dir, boost) {
      // Roulette / block reflection: reverse + amplify
      this.owner = owner;
      this.ownerTimer = 6;
      this.vx = dir * Math.max(11, Math.abs(this.vx) * (boost || 1.25));
      this.vy = this.vy * 0.6 - 2.5;
      this.curve = 0;
      this._cap();
      FCG.Audio.sfx("header");
    }

    _cap() {
      const s = this.speed();
      if (s > MAXSPD) { this.vx *= MAXSPD / s; this.vy *= MAXSPD / s; }
    }

    update(dt) {
      if (this.ownerTimer > 0) this.ownerTimer--;
      if (this.hitCooldown > 0) this.hitCooldown--;

      // homing (super shots)
      if (this.homing && this.homing.time > 0) {
        this.homing.time--;
        const tx = this.homing.tx(), ty = this.homing.ty();
        const ang = Math.atan2(ty - this.y, tx - this.x);
        const spd = Math.max(14, this.speed());
        this.vx = FCG.lerp(this.vx, Math.cos(ang) * spd, this.homing.str * 0.12);
        this.vy = FCG.lerp(this.vy, Math.sin(ang) * spd, this.homing.str * 0.12);
        if (this.homing.time <= 0) this.homing = null;
      }

      // physics
      this.vx += this.curve;
      this.curve *= 0.94;
      this.vy += FCG.GRAVITY * 0.5; // floaty ball
      this.x += this.vx;
      this.y += this.vy;

      // walls
      if (this.x < FCG.LWALL - 6 + this.r) {
        this.x = FCG.LWALL - 6 + this.r;
        this.vx = Math.abs(this.vx) * 0.78;
        this._bounceSfx();
      } else if (this.x > FCG.RWALL + 6 - this.r) {
        this.x = FCG.RWALL + 6 - this.r;
        this.vx = -Math.abs(this.vx) * 0.78;
        this._bounceSfx();
      }
      // ceiling
      if (this.y < 24 + this.r) { this.y = 24 + this.r; this.vy = Math.abs(this.vy) * 0.6; }
      // ground
      const gy = FCG.GROUND - this.r + 2;
      if (this.y > gy) {
        this.y = gy;
        if (Math.abs(this.vy) > 1.2) { this.vy = -Math.abs(this.vy) * 0.62; this._bounceSfx(); }
        else this.vy = 0;
        this.vx *= 0.965; // rolling friction
        if (Math.abs(this.vx) < 0.05) this.vx = 0;
        if (this.speed() < DANGER_SPEED) this.super = false;
      }

      // spin & trail
      this.spin += this.vx * 0.04;
      const sp = this.speed();
      this.fire = FCG.clamp((sp - DANGER_SPEED) / 14, 0, 1) * (this.dangerous() ? 1 : 0.4);
      this.trail.push({ x: this.x, y: this.y });
      const maxTrail = sp > 12 ? 10 : 5;
      while (this.trail.length > maxTrail) this.trail.shift();

      if (sp < DANGER_SPEED) this.super = false;
    }

    _bounceSfx() {
      const t = FCG.now();
      if (t - this.lastBounceSfx > 60) { FCG.Audio.sfx("bounce"); this.lastBounceSfx = t; }
    }

    draw(ctx) {
      // trail
      for (let i = 0; i < this.trail.length; i++) {
        const t = this.trail[i];
        const a = (i / this.trail.length) * 0.5;
        ctx.globalAlpha = a;
        ctx.fillStyle = this.super ? "#ff5d73" : this.fire > 0.3 ? "#ffd23f" : "#ffffff";
        const rr = this.r * (0.4 + 0.5 * (i / this.trail.length));
        ctx.beginPath();
        ctx.arc(t.x, t.y, rr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // fire aura
      if (this.fire > 0.15) {
        ctx.save();
        ctx.globalAlpha = this.fire * 0.8;
        const g = ctx.createRadialGradient(this.x, this.y, 2, this.x, this.y, this.r * 2.4);
        g.addColorStop(0, this.super ? "rgba(255,90,110,0.9)" : "rgba(255,180,40,0.9)");
        g.addColorStop(1, "rgba(255,80,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.r * 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // shadow on ground
      const sh = FCG.clamp(1 - (FCG.GROUND - this.y) / 360, 0.12, 0.5);
      ctx.globalAlpha = sh * 0.5;
      ctx.fillStyle = "#000";
      ctx.beginPath();
      ctx.ellipse(this.x, FCG.GROUND + 6, this.r * 1.2 * sh + 6, 4 * sh + 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // ball
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.spin);
      // white sphere
      const grad = ctx.createRadialGradient(-4, -5, 2, 0, 0, this.r);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(1, "#cfd6de");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, this.r, 0, Math.PI * 2);
      ctx.fill();
      // pentagons
      ctx.fillStyle = "#16181d";
      const pent = (cx, cy, s) => {
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
          const px = cx + Math.cos(a) * s;
          const py = cy + Math.sin(a) * s;
          i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      };
      pent(0, 0, this.r * 0.42);
      pent(-this.r * 0.7, -this.r * 0.2, this.r * 0.24);
      pent(this.r * 0.7, this.r * 0.1, this.r * 0.24);
      pent(0, this.r * 0.75, this.r * 0.22);
      ctx.strokeStyle = "rgba(0,0,0,0.25)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, this.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  Ball.DANGER_SPEED = DANGER_SPEED;
  FCG.Ball = Ball;
})();
