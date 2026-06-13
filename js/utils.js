/* ===========================================================
   utils.js — shared namespace, constants, math & canvas helpers
   =========================================================== */
(function () {
  "use strict";

  const FCG = (window.FCG = window.FCG || {});

  // ---- World constants (logical canvas resolution) ----
  FCG.W = 960;
  FCG.H = 540;
  FCG.GROUND = 476;     // y of the pitch / fighters' feet
  FCG.LWALL = 60;       // left bound for fighter centers
  FCG.RWALL = 900;      // right bound for fighter centers
  FCG.GRAVITY = 0.64;   // px / frame^2 at 60fps
  FCG.FPS = 60;

  // ---- Math helpers ----
  FCG.clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  FCG.lerp = (a, b, t) => a + (b - a) * t;
  FCG.rand = (a, b) => a + Math.random() * (b - a);
  FCG.randint = (a, b) => Math.floor(FCG.rand(a, b + 1));
  FCG.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  FCG.sign = (x) => (x < 0 ? -1 : x > 0 ? 1 : 0);
  FCG.dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  FCG.approach = (v, target, step) => {
    if (v < target) return Math.min(v + step, target);
    if (v > target) return Math.max(v - step, target);
    return v;
  };

  // Axis-aligned box overlap. Boxes: {x,y,w,h} with x,y = top-left.
  FCG.aabb = (a, b) =>
    a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  // Circle vs box overlap
  FCG.circleBox = (cx, cy, r, b) => {
    const nx = FCG.clamp(cx, b.x, b.x + b.w);
    const ny = FCG.clamp(cy, b.y, b.y + b.h);
    return (cx - nx) ** 2 + (cy - ny) ** 2 <= r * r;
  };

  // ---- Canvas drawing helpers ----
  FCG.roundRect = function (ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  // Draw text with an outline for readability over busy backgrounds
  FCG.outlineText = function (ctx, text, x, y, opts) {
    opts = opts || {};
    ctx.save();
    ctx.font = opts.font || "20px Trebuchet MS";
    ctx.textAlign = opts.align || "center";
    ctx.textBaseline = opts.baseline || "alphabetic";
    if (opts.shadow) {
      ctx.shadowColor = "rgba(0,0,0,0.6)";
      ctx.shadowBlur = opts.shadow;
      ctx.shadowOffsetY = 2;
    }
    ctx.lineWidth = opts.lw || 4;
    ctx.strokeStyle = opts.stroke || "rgba(0,0,0,0.85)";
    ctx.strokeText(text, x, y);
    ctx.shadowBlur = 0;
    ctx.fillStyle = opts.fill || "#fff";
    ctx.fillText(text, x, y);
    ctx.restore();
  };

  // Simple deterministic value noise for crowd / stands
  FCG.hash = function (n) {
    const s = Math.sin(n * 127.1) * 43758.5453;
    return s - Math.floor(s);
  };

  // Shade/tint a hex color by amount (-1..1)
  FCG.shade = function (hex, amt) {
    let c = hex.replace("#", "");
    if (c.length === 3) c = c.split("").map((x) => x + x).join("");
    let r = parseInt(c.substr(0, 2), 16);
    let g = parseInt(c.substr(2, 2), 16);
    let b = parseInt(c.substr(4, 2), 16);
    const f = (v) =>
      Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt);
    r = FCG.clamp(f(r), 0, 255);
    g = FCG.clamp(f(g), 0, 255);
    b = FCG.clamp(f(b), 0, 255);
    return `rgb(${r},${g},${b})`;
  };

  FCG.now = () =>
    typeof performance !== "undefined" ? performance.now() : Date.now();
})();
