/* ===========================================================
   ui.js — HUD (health/meter/timer/rounds/combo) and all menu
   screens. Screen helpers register clickable regions on
   game.buttons for pointer/touch hit-testing.
   =========================================================== */
(function () {
  "use strict";
  const FCG = (window.FCG = window.FCG || {});

  class UI {
    constructor() {}

    // ---------- mini character portrait ----------
    portrait(ctx, ch, x, y, r, flip) {
      const c = ch.colors;
      ctx.save();
      ctx.translate(x, y);
      // collar / shoulders
      ctx.fillStyle = c.jersey;
      FCG.roundRect(ctx, -r * 1.1, r * 0.5, r * 2.2, r * 1.3, 6);
      ctx.fill();
      // head
      ctx.fillStyle = c.skin;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      // hair
      ctx.fillStyle = c.hair;
      if (ch.hairStyle === "bald") {
        ctx.beginPath(); ctx.arc(0, -2, r, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
      } else if (ch.hairStyle === "curly") {
        for (let i = 0; i < 7; i++) { const a = Math.PI + (i / 6) * Math.PI; ctx.beginPath(); ctx.arc(Math.cos(a) * (r - 1), -2 + Math.sin(a) * (r - 1), r * 0.32, 0, Math.PI * 2); ctx.fill(); }
      } else if (ch.hairStyle === "buzz") {
        ctx.beginPath(); ctx.arc(0, -1, r + 1, Math.PI, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(0, -2, r + 1, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
      }
      // eyes
      ctx.fillStyle = "#10131a";
      const ex = flip ? -1 : 1;
      ctx.beginPath(); ctx.arc(ex * 4, 1, r * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ex * 9, 1, r * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // ---------- in-fight HUD ----------
    drawHUD(ctx, game) {
      const f1 = game.fighters[0], f2 = game.fighters[1];
      this._healthBar(ctx, f1, 28, 26, false);
      this._healthBar(ctx, f2, FCG.W - 28, 26, true);

      // portraits
      this.portrait(ctx, f1.char, 52, 86, 22, false);
      this.portrait(ctx, f2.char, FCG.W - 52, 86, 22, true);

      // names
      FCG.outlineText(ctx, f1.char.name, 86, 36, { font: "bold 18px Trebuchet MS", align: "left", fill: "#fff", lw: 4 });
      FCG.outlineText(ctx, f2.char.name, FCG.W - 86, 36, { font: "bold 18px Trebuchet MS", align: "right", fill: "#fff", lw: 4 });

      // round pips
      this._pips(ctx, f1, 88, 52, game.roundsToWin, false);
      this._pips(ctx, f2, FCG.W - 88, 52, game.roundsToWin, true);

      // timer
      const sec = Math.ceil(game.timer);
      ctx.save();
      ctx.fillStyle = "rgba(8,12,22,0.8)";
      FCG.roundRect(ctx, FCG.W / 2 - 38, 18, 76, 50, 10);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.3)";
      ctx.lineWidth = 2; ctx.stroke();
      FCG.outlineText(ctx, String(Math.max(0, sec)), FCG.W / 2, 56, { font: "900 34px Trebuchet MS", fill: sec <= 10 ? "#ff5d73" : "#fff", lw: 4 });
      ctx.restore();

      // combo counters
      this._combo(ctx, f1, 150, 150, false);
      this._combo(ctx, f2, FCG.W - 150, 150, true);
    }

    _healthBar(ctx, f, edgeX, y, right) {
      const W = 400, H = 24;
      const x = right ? edgeX - W : edgeX;
      const pct = FCG.clamp(f.hp / f.maxHp, 0, 1);
      const gpct = FCG.clamp(f.ghost / f.maxHp, 0, 1);

      ctx.save();
      // frame
      ctx.fillStyle = "rgba(6,10,18,0.85)";
      FCG.roundRect(ctx, x - 3, y - 3, W + 6, H + 6, 6);
      ctx.fill();
      // empty
      ctx.fillStyle = "#20283c";
      FCG.roundRect(ctx, x, y, W, H, 4);
      ctx.fill();

      // ghost (recoverable) — drawn under main fill
      const drawFill = (p, color) => {
        const w = W * p;
        const fx = right ? x + W - w : x;
        ctx.fillStyle = color;
        FCG.roundRect(ctx, fx, y, w, H, 4);
        ctx.fill();
      };
      drawFill(gpct, "rgba(255,210,63,0.55)");

      // main fill with gradient; red when low / rage
      const low = pct < 0.28;
      const g = ctx.createLinearGradient(0, y, 0, y + H);
      if (low) { g.addColorStop(0, "#ff7a8a"); g.addColorStop(1, "#c41030"); }
      else { g.addColorStop(0, "#7CFFB2"); g.addColorStop(1, "#1f9e57"); }
      drawFill(pct, g);

      // shine
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      const w = W * pct, fx = right ? x + W - w : x;
      FCG.roundRect(ctx, fx, y + 2, w, H * 0.4, 3);
      ctx.fill();

      ctx.strokeStyle = "rgba(255,255,255,0.25)";
      ctx.lineWidth = 1.5;
      FCG.roundRect(ctx, x, y, W, H, 4);
      ctx.stroke();

      // super meter
      const my = y + H + 6, MH = 8, MW = W * 0.86;
      const mx = right ? x + W - MW : x;
      ctx.fillStyle = "rgba(6,10,18,0.7)";
      FCG.roundRect(ctx, mx, my, MW, MH, 3); ctx.fill();
      const mp = f.meter / 100;
      const full = f.meter >= 100;
      const mw = MW * mp, mfx = right ? mx + MW - mw : mx;
      ctx.fillStyle = full ? (Math.sin(FCG.now() / 100) > 0 ? "#ff3b54" : "#ffd23f") : "#38b6ff";
      FCG.roundRect(ctx, mfx, my, mw, MH, 3); ctx.fill();
      if (full) {
        FCG.outlineText(ctx, "SUPER!", right ? mx + MW - 4 : mx + 4, my + MH + 12, { font: "900 11px Trebuchet MS", align: right ? "right" : "left", fill: "#ffd23f", lw: 3 });
      }
      ctx.restore();
    }

    _pips(ctx, f, x, y, need, right) {
      for (let i = 0; i < need; i++) {
        const px = right ? x - i * 16 : x + i * 16;
        ctx.beginPath();
        ctx.arc(px, y, 5, 0, Math.PI * 2);
        ctx.fillStyle = i < f.wins ? "#ffd23f" : "rgba(255,255,255,0.2)";
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.6)";
        ctx.lineWidth = 1; ctx.stroke();
      }
    }

    _combo(ctx, f, x, y, right) {
      if (f.combo < 2 || f.comboTimer <= 0) return;
      const a = FCG.clamp(f.comboTimer / 20, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      FCG.outlineText(ctx, f.combo + "", x, y, { font: "900 46px Trebuchet MS", fill: "#ffd23f", lw: 5, align: right ? "right" : "left" });
      FCG.outlineText(ctx, "HITS!", x + (right ? -2 : 2), y + 24, { font: "900 20px Trebuchet MS", fill: "#fff", lw: 4, align: right ? "right" : "left" });
      ctx.restore();
    }

    // ---------- announce banner ----------
    drawAnnounce(ctx, game) {
      if (!game.announceText || game.announceT <= 0) return;
      const total = game.announceTotal;
      const k = game.announceT / total;
      const t = 1 - k;
      // slide-in / hold / slide-out scale
      let scale = 1, alpha = 1;
      if (t < 0.18) scale = FCG.lerp(2.4, 1, t / 0.18);
      else if (k < 0.2) alpha = k / 0.2;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(FCG.W / 2, FCG.H * 0.4);
      ctx.scale(scale, scale);
      FCG.outlineText(ctx, game.announceText, 0, 0, { font: "900 64px Trebuchet MS", fill: game.announceColor || "#fff", lw: 7, shadow: 10 });
      if (game.announceSub) {
        FCG.outlineText(ctx, game.announceSub, 0, 44, { font: "bold 22px Trebuchet MS", fill: "#ffd23f", lw: 4 });
      }
      ctx.restore();
    }

    // ================= MENUS =================
    _bg(ctx, t) {
      const g = ctx.createLinearGradient(0, 0, 0, FCG.H);
      g.addColorStop(0, "#0a1430");
      g.addColorStop(1, "#06080f");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, FCG.W, FCG.H);
      // moving pitch lines
      ctx.strokeStyle = "rgba(47,227,155,0.08)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const y = ((i * 60 + t * 0.6) % (FCG.H + 60)) - 30;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(FCG.W, y - 30); ctx.stroke();
      }
      // floating balls
      for (let i = 0; i < 6; i++) {
        const bx = (FCG.hash(i * 3) * FCG.W + t * (0.3 + i * 0.1)) % FCG.W;
        const by = 80 + FCG.hash(i * 7) * 360 + Math.sin(t * 0.02 + i) * 20;
        ctx.globalAlpha = 0.12;
        ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.arc(bx, by, 10 + i, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    button(ctx, game, id, label, x, y, w, h, opts) {
      opts = opts || {};
      game.buttons.push({ id, x: x - w / 2, y, w, h });
      const sel = game.sel === id;
      ctx.save();
      ctx.fillStyle = sel ? (opts.activeBg || "rgba(47,227,155,0.9)") : "rgba(16,24,42,0.85)";
      FCG.roundRect(ctx, x - w / 2, y, w, h, 12);
      ctx.fill();
      ctx.strokeStyle = sel ? "#fff" : "rgba(255,255,255,0.25)";
      ctx.lineWidth = sel ? 3 : 2;
      FCG.roundRect(ctx, x - w / 2, y, w, h, 12);
      ctx.stroke();
      FCG.outlineText(ctx, label, x, y + h / 2 + 7, { font: "900 " + (opts.fs || 24) + "px Trebuchet MS", fill: sel ? "#06210f" : "#eaf2ff", lw: sel ? 2 : 4, stroke: sel ? "rgba(255,255,255,0.5)" : "rgba(0,0,0,0.8)" });
      ctx.restore();
    }

    drawTitle(ctx, game, t) {
      this._bg(ctx, t);
      game.buttons = [];
      // logo
      ctx.save();
      ctx.textAlign = "center";
      const bob = Math.sin(t * 0.04) * 4;
      ctx.translate(FCG.W / 2, 150 + bob);
      FCG.outlineText(ctx, "PITCH", 0, -34, { font: "900 78px Trebuchet MS", fill: "#ffd23f", lw: 8, stroke: "#1a1206", shadow: 12 });
      FCG.outlineText(ctx, "FIGHTERS", 0, 36, { font: "900 78px Trebuchet MS", fill: "#2fe39b", lw: 8, stroke: "#06210f", shadow: 12 });
      FCG.outlineText(ctx, "★ FOOTBALLERS OF FURY ★", 0, 74, { font: "bold 20px Trebuchet MS", fill: "#fff", lw: 3 });
      ctx.restore();

      this.button(ctx, game, "arcade", "ARCADE", FCG.W / 2, 268, 300, 56);
      this.button(ctx, game, "versus", "VERSUS  (2P)", FCG.W / 2, 332, 300, 52, { fs: 22 });
      this.button(ctx, game, "howto", "HOW TO PLAY", FCG.W / 2, 392, 300, 46, { fs: 20 });

      FCG.outlineText(ctx, game.audioReady ? "♪ sound on — tap ♪ to toggle" : "tap anywhere to enable sound", FCG.W / 2, 470, { font: "14px Trebuchet MS", fill: "#9fb0cc", lw: 2 });
      // sound toggle button
      game.buttons.push({ id: "soundtoggle", x: FCG.W - 60, y: 20, w: 40, h: 40 });
      ctx.fillStyle = "rgba(16,24,42,0.85)";
      FCG.roundRect(ctx, FCG.W - 60, 20, 40, 40, 8); ctx.fill();
      FCG.outlineText(ctx, FCG.Audio.musicOn ? "♪" : "✕", FCG.W - 40, 47, { font: "20px Trebuchet MS", fill: "#fff", lw: 2 });
      FCG.outlineText(ctx, "v1.0 — a parody tribute. tap a fighter to begin.", FCG.W / 2, 512, { font: "12px Trebuchet MS", fill: "#5a6a88", lw: 1 });
    }

    drawHowTo(ctx, game, t) {
      this._bg(ctx, t);
      game.buttons = [];
      ctx.fillStyle = "rgba(8,12,22,0.85)";
      FCG.roundRect(ctx, 80, 50, FCG.W - 160, FCG.H - 130, 16);
      ctx.fill();
      FCG.outlineText(ctx, "HOW TO PLAY", FCG.W / 2, 96, { font: "900 38px Trebuchet MS", fill: "#ffd23f", lw: 5 });
      const lines = [
        "⚽  The ONLY weapon is the ball — kick & head it at your rival.",
        "👟  KICK / PUNCH to brawl up close (Tekken-style) and to strike the ball.",
        "★  SKILL = your signature shot (curve, knuckleball, bicycle kick…).",
        "🛡  BLOCK to guard. Block LOW (down) vs rollers, STAND vs overheads.",
        "🔼  JUMP to head high balls back. Land combos to charge SUPER.",
        "💥  SUPER (meter full) unleashes your legendary move.",
        "",
        "MOBILE: left pad moves/jumps, right buttons act.",
        "KEYBOARD P1: A/D move · W jump · S crouch · J punch · K kick · L skill · ; block · U super",
        "KEYBOARD P2: arrows · Numpad 1/2/3 punch/kick/skill · 0 block · 5 super",
      ];
      ctx.textAlign = "left";
      let y = 140;
      for (const l of lines) {
        FCG.outlineText(ctx, l, 120, y, { font: (l.startsWith("KEY") ? "bold 15px" : "16px") + " Trebuchet MS", fill: l.startsWith("KEY") ? "#9fd6ff" : "#eaf2ff", lw: 2, align: "left" });
        y += 30;
      }
      this.button(ctx, game, "back", "BACK", FCG.W / 2, FCG.H - 66, 200, 46, { fs: 22 });
    }

    drawSelect(ctx, game, t) {
      this._bg(ctx, t);
      game.buttons = [];
      const title = game.mode === "versus"
        ? (game.selectWho === 0 ? "PLAYER 1 — CHOOSE" : "PLAYER 2 — CHOOSE")
        : "CHOOSE YOUR LEGEND";
      FCG.outlineText(ctx, title, FCG.W / 2, 54, { font: "900 34px Trebuchet MS", fill: "#2fe39b", lw: 5 });

      const cols = FCG.CHARACTERS.length;
      const cw = 132, gap = 12;
      const totalW = cols * cw + (cols - 1) * gap;
      let x0 = (FCG.W - totalW) / 2;
      const cardY = 86, cardH = 210;

      FCG.CHARACTERS.forEach((ch, i) => {
        const x = x0 + i * (cw + gap);
        const sel = game.sel === "char_" + i;
        game.buttons.push({ id: "char_" + i, x, y: cardY, w: cw, h: cardH });
        ctx.save();
        // card
        const g = ctx.createLinearGradient(0, cardY, 0, cardY + cardH);
        g.addColorStop(0, FCG.shade(ch.colors.jersey, -0.2));
        g.addColorStop(1, "#0a0f1c");
        ctx.fillStyle = g;
        FCG.roundRect(ctx, x, cardY, cw, cardH, 12); ctx.fill();
        ctx.lineWidth = sel ? 4 : 2;
        ctx.strokeStyle = sel ? "#ffd23f" : "rgba(255,255,255,0.2)";
        FCG.roundRect(ctx, x, cardY, cw, cardH, 12); ctx.stroke();
        if (sel) { ctx.shadowColor = "#ffd23f"; ctx.shadowBlur = 18; FCG.roundRect(ctx, x, cardY, cw, cardH, 12); ctx.stroke(); ctx.shadowBlur = 0; }

        // portrait
        this.portrait(ctx, ch, x + cw / 2, cardY + 56, 30, false);
        // name + flag
        FCG.outlineText(ctx, ch.flag + " " + ch.name, x + cw / 2, cardY + 118, { font: "900 15px Trebuchet MS", fill: "#fff", lw: 3 });
        FCG.outlineText(ctx, '"' + ch.nick + '"', x + cw / 2, cardY + 136, { font: "italic 12px Trebuchet MS", fill: "#ffd23f", lw: 2 });
        // stat bars
        const stats = [["SPD", ch.stats.speed], ["PWR", ch.stats.power], ["DEF", ch.stats.defense]];
        stats.forEach((s, si) => {
          const sy = cardY + 152 + si * 16;
          FCG.outlineText(ctx, s[0], x + 26, sy + 8, { font: "bold 10px Trebuchet MS", fill: "#9fb0cc", lw: 1, align: "left" });
          ctx.fillStyle = "rgba(255,255,255,0.15)";
          FCG.roundRect(ctx, x + 50, sy, 64, 8, 3); ctx.fill();
          ctx.fillStyle = ch.colors.accent;
          FCG.roundRect(ctx, x + 50, sy, 64 * (s[1] / 10), 8, 3); ctx.fill();
        });
        ctx.restore();
      });

      // selected character blurb + skill
      const cur = game.hoverChar();
      if (cur) {
        FCG.outlineText(ctx, "★ " + cur.skill.name + "   ·   SUPER: " + cur.super.name, FCG.W / 2, 330, { font: "bold 18px Trebuchet MS", fill: cur.skill.color, lw: 3 });
        FCG.outlineText(ctx, cur.bio, FCG.W / 2, 356, { font: "15px Trebuchet MS", fill: "#cdd8ec", lw: 2 });
      }
      this.button(ctx, game, "selconfirm", "FIGHT! ▶", FCG.W / 2, 384, 240, 50, { fs: 24, activeBg: "rgba(255,59,84,0.9)" });
      this.button(ctx, game, "back", "BACK", FCG.W / 2, 446, 160, 40, { fs: 18 });
    }

    drawVS(ctx, game, t) {
      this._bg(ctx, t);
      game.buttons = [];
      const c1 = game.pick1, c2 = game.pick2;
      const k = FCG.clamp(t / 40, 0, 1);
      // left slides in
      ctx.save();
      ctx.translate(FCG.lerp(-300, 0, k), 0);
      this._vsPanel(ctx, c1, FCG.W * 0.27, false);
      ctx.restore();
      ctx.save();
      ctx.translate(FCG.lerp(300, 0, k), 0);
      this._vsPanel(ctx, c2, FCG.W * 0.73, true);
      ctx.restore();
      // VS
      const p = Math.sin(t * 0.2) * 0.1 + 1;
      ctx.save();
      ctx.translate(FCG.W / 2, FCG.H / 2);
      ctx.scale(p, p);
      FCG.outlineText(ctx, "VS", 0, 24, { font: "900 90px Trebuchet MS", fill: "#ff3b54", lw: 8, stroke: "#2a0008", shadow: 14 });
      ctx.restore();
      FCG.outlineText(ctx, game.stage ? game.stage.theme.name : "", FCG.W / 2, FCG.H - 30, { font: "bold 18px Trebuchet MS", fill: "#ffd23f", lw: 3 });
      if (game.mode === "arcade") FCG.outlineText(ctx, "MATCH " + (game.ladderIndex + 1) + " / " + FCG.LADDER.length, FCG.W / 2, 40, { font: "bold 18px Trebuchet MS", fill: "#9fd6ff", lw: 3 });
    }

    _vsPanel(ctx, ch, cx, flip) {
      this.portrait(ctx, ch, cx, 210, 70, flip);
      FCG.outlineText(ctx, ch.name, cx, 320, { font: "900 30px Trebuchet MS", fill: "#fff", lw: 5 });
      FCG.outlineText(ctx, ch.flag + '  "' + ch.nick + '"', cx, 350, { font: "italic 18px Trebuchet MS", fill: "#ffd23f", lw: 3 });
    }

    drawPause(ctx, game) {
      ctx.save();
      ctx.fillStyle = "rgba(4,6,12,0.78)";
      ctx.fillRect(0, 0, FCG.W, FCG.H);
      ctx.restore();
      game.buttons = [];
      FCG.outlineText(ctx, "PAUSED", FCG.W / 2, 150, { font: "900 56px Trebuchet MS", fill: "#fff", lw: 6 });
      this.button(ctx, game, "resume", "RESUME", FCG.W / 2, 220, 280, 52);
      this.button(ctx, game, "togglesound", FCG.Audio.musicOn ? "MUSIC: ON" : "MUSIC: OFF", FCG.W / 2, 284, 280, 46, { fs: 20 });
      this.button(ctx, game, "quit", "QUIT TO MENU", FCG.W / 2, 342, 280, 46, { fs: 20 });
    }

    drawResult(ctx, game, t) {
      ctx.save();
      ctx.fillStyle = "rgba(4,6,12,0.6)";
      ctx.fillRect(0, 0, FCG.W, FCG.H);
      ctx.restore();
      game.buttons = [];
      const won = game.matchWinner;
      if (game.mode === "arcade" && game.playerWonMatch && game.ladderIndex + 1 >= FCG.LADDER.length && game.arcadeComplete) {
        FCG.outlineText(ctx, "★ CHAMPION ★", FCG.W / 2, 130, { font: "900 60px Trebuchet MS", fill: "#ffd23f", lw: 7 });
        FCG.outlineText(ctx, game.pick1.name + " wins the FURY CUP!", FCG.W / 2, 180, { font: "bold 24px Trebuchet MS", fill: "#fff", lw: 4 });
      } else {
        const name = won ? won.char.name : "DRAW";
        FCG.outlineText(ctx, won ? "WINNER" : "DRAW", FCG.W / 2, 130, { font: "900 56px Trebuchet MS", fill: "#2fe39b", lw: 6 });
        FCG.outlineText(ctx, name, FCG.W / 2, 184, { font: "900 40px Trebuchet MS", fill: "#fff", lw: 5 });
        if (won) FCG.outlineText(ctx, '"' + won.char.taunt + '"', FCG.W / 2, 218, { font: "italic 22px Trebuchet MS", fill: "#ffd23f", lw: 3 });
      }

      if (game.mode === "arcade" && game.playerWonMatch && !game.arcadeComplete) {
        this.button(ctx, game, "next", "NEXT MATCH ▶", FCG.W / 2, 280, 280, 54, { fs: 24, activeBg: "rgba(255,59,84,0.9)" });
      } else {
        this.button(ctx, game, "rematch", "REMATCH", FCG.W / 2, 280, 280, 50);
      }
      this.button(ctx, game, "menu", "MAIN MENU", FCG.W / 2, 344, 280, 46, { fs: 20 });
    }
  }

  FCG.UI = UI;
})();
