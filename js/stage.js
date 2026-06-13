/* ===========================================================
   stage.js — procedural stadium background (sky, crowd, pitch,
   floodlights, goals, advertising boards).
   =========================================================== */
(function () {
  "use strict";
  const FCG = (window.FCG = window.FCG || {});

  const HORIZON = 300;

  class Stage {
    constructor(theme) {
      this.theme = theme || FCG.STAGES[0];
      this._crowd = this._buildCrowd();
    }

    setTheme(theme) { this.theme = theme; this._crowd = this._buildCrowd(); }

    _buildCrowd() {
      // pre-place crowd dots so they don't shimmer randomly each frame
      const dots = [];
      for (let i = 0; i < 900; i++) {
        const r = FCG.hash(i * 1.7);
        const r2 = FCG.hash(i * 3.3 + 5);
        const x = r * FCG.W;
        const y = 72 + r2 * (HORIZON - 96);
        dots.push({ x, y, c: FCG.hash(i * 5.1) });
      }
      return dots;
    }

    draw(ctx, t) {
      const th = this.theme;
      // sky
      const sky = ctx.createLinearGradient(0, 0, 0, HORIZON + 40);
      sky.addColorStop(0, th.sky[0]);
      sky.addColorStop(1, th.sky[1]);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, FCG.W, HORIZON + 40);

      // floodlights
      if (th.lights) {
        for (const lx of [120, FCG.W - 120]) {
          ctx.save();
          const g = ctx.createRadialGradient(lx, 30, 4, lx, 30, 260);
          g.addColorStop(0, "rgba(255,255,235,0.35)");
          g.addColorStop(1, "rgba(255,255,235,0)");
          ctx.fillStyle = g;
          ctx.fillRect(lx - 260, 0, 520, HORIZON);
          ctx.restore();
          // pylon
          ctx.fillStyle = "#0c1018";
          ctx.fillRect(lx - 4, 8, 8, 50);
          ctx.fillStyle = "#cfe3ff";
          for (let i = 0; i < 6; i++) ctx.fillRect(lx - 18 + (i % 3) * 12, 8 + Math.floor(i / 3) * 10, 8, 7);
        }
      }

      // upper stand roof silhouette
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.moveTo(0, 58);
      ctx.lineTo(FCG.W, 58);
      ctx.lineTo(FCG.W, 74);
      ctx.lineTo(0, 74);
      ctx.fill();

      // crowd base
      ctx.fillStyle = th.crowd;
      ctx.globalAlpha = 0.5;
      ctx.fillRect(0, 70, FCG.W, HORIZON - 84);
      ctx.globalAlpha = 1;

      // crowd dots
      for (const d of this._crowd) {
        const flick = (d.c + Math.sin(t * 0.05 + d.x) * 0.04);
        ctx.fillStyle = d.c > 0.85
          ? "rgba(255,255,255,0.9)"
          : `rgba(${180 + d.c * 60 | 0},${180 + d.c * 50 | 0},${200 + d.c * 40 | 0},0.5)`;
        const s = 2 + (d.c > 0.7 ? 1 : 0);
        ctx.fillRect(d.x, d.y + Math.sin(t * 0.08 + d.x * 0.3) * 0.6, s, s + 1);
      }
      // sparkle camera flashes
      for (let i = 0; i < 4; i++) {
        const fp = (t * 0.6 + i * 90) % 360;
        if (fp < 8) {
          const fx = FCG.hash(Math.floor(t / 60) * 7 + i * 3) * FCG.W;
          const fy = 80 + FCG.hash(Math.floor(t / 60) * 11 + i) * (HORIZON - 110);
          ctx.fillStyle = "rgba(255,255,255," + (1 - fp / 8) + ")";
          ctx.fillRect(fx, fy, 3, 3);
        }
      }

      // advertising boards behind pitch
      this._ads(ctx, t);

      // pitch (perspective grass with mow stripes)
      const grass = th.grass;
      ctx.fillStyle = grass;
      ctx.fillRect(0, HORIZON + 24, FCG.W, FCG.H - HORIZON - 24);
      const stripes = 9;
      for (let i = 0; i < stripes; i++) {
        const y0 = HORIZON + 24 + (i / stripes) * (FCG.H - HORIZON - 24);
        const y1 = HORIZON + 24 + ((i + 1) / stripes) * (FCG.H - HORIZON - 24);
        if (i % 2 === 0) {
          ctx.fillStyle = FCG.shade(grass, 0.06);
          ctx.fillRect(0, y0, FCG.W, y1 - y0);
        }
      }
      // perspective side lines converging to center
      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(FCG.W * 0.4, HORIZON + 24);
      ctx.lineTo(-40, FCG.H);
      ctx.moveTo(FCG.W * 0.6, HORIZON + 24);
      ctx.lineTo(FCG.W + 40, FCG.H);
      ctx.stroke();
      // halfway line at back
      ctx.beginPath();
      ctx.moveTo(0, HORIZON + 26);
      ctx.lineTo(FCG.W, HORIZON + 26);
      ctx.stroke();

      // goals at back corners
      this._goal(ctx, 60, HORIZON + 24);
      this._goal(ctx, FCG.W - 60, HORIZON + 24);

      // subtle vignette
      const vg = ctx.createRadialGradient(FCG.W / 2, FCG.H / 2, 200, FCG.W / 2, FCG.H / 2, 640);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, "rgba(0,0,0,0.35)");
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, FCG.W, FCG.H);
    }

    _ads(ctx, t) {
      const y = HORIZON - 6;
      const slogans = ["FÚTBOL", "PITCH FIGHTERS", "GOOOAL", "FURY CUP", "BICICLETA", "★ ★ ★"];
      ctx.save();
      ctx.fillStyle = "#0b0f18";
      ctx.fillRect(0, y, FCG.W, 30);
      const colors = ["#2fe39b", "#ffd23f", "#38b6ff", "#ff5d73"];
      const seg = 160;
      for (let x = -((t * 0.6) % seg); x < FCG.W; x += seg) {
        ctx.fillStyle = colors[Math.floor((x / seg + t * 0.01)) % colors.length] || "#2fe39b";
        ctx.globalAlpha = 0.85;
        ctx.fillRect(x + 4, y + 4, seg - 8, 22);
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#0b0f18";
        ctx.font = "bold 14px Trebuchet MS";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const s = slogans[Math.abs(Math.floor(x / seg)) % slogans.length];
        ctx.fillText(s, x + seg / 2, y + 15);
      }
      ctx.restore();
    }

    _goal(ctx, cx, baseY) {
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 3;
      const w = 54, h = 40;
      ctx.strokeRect(cx - w / 2, baseY - h, w, h);
      // net
      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.lineWidth = 1;
      for (let i = 1; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(cx - w / 2 + (i / 6) * w, baseY - h);
        ctx.lineTo(cx - w / 2 + (i / 6) * w, baseY);
        ctx.stroke();
      }
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(cx - w / 2, baseY - h + (i / 4) * h);
        ctx.lineTo(cx + w / 2, baseY - h + (i / 4) * h);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  FCG.Stage = Stage;
})();
