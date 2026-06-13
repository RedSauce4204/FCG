/* ===========================================================
   game.js — orchestrator: game loop, state machine, collision
   resolution, round/match flow, menus, input routing.
   =========================================================== */
(function () {
  "use strict";
  const FCG = (window.FCG = window.FCG || {});
  const STEP = 1 / 60;

  class Game {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.fx = new FCG.Effects();
      FCG.effects = this.fx;
      this.ui = new FCG.UI();

      this.state = "title";
      this.t = 0;
      this.sel = "arcade";
      this.buttons = [];
      this.pointerClick = null;
      this.audioReady = false;

      this.mode = "arcade";
      this.selectWho = 0;
      this.charCursor = 0;
      this.pick1Id = "pulga";
      this.pick2Id = "phenom";
      this.pick1 = null; this.pick2 = null;

      this.ladderList = [];
      this.ladderIndex = 0;

      this.fighters = [];
      this.ball = new FCG.Ball();
      this.stage = new FCG.Stage(FCG.STAGES[0]);

      this.roundsToWin = 2;
      this.wins = [0, 0];
      this.round = 0;
      this.timer = 60;
      this.phase = "ready";   // ready | fight | ko | timeover
      this.readyT = 0;
      this.koT = 0;
      this.hitstop = 0;

      this.announceText = "";
      this.announceSub = "";
      this.announceColor = "#fff";
      this.announceT = 0;
      this.announceTotal = 1;

      this.vsT = 0;
      this.resultT = 0;
      this.prevState = "title";
      this.matchWinner = null;
      this.playerWonMatch = false;
      this.arcadeComplete = false;

      this._bindPointer();
      this._bindFirstGesture();
      FCG.Input.bind();

      this.last = FCG.now();
      this.acc = 0;
      this._loop = this._loop.bind(this);
      requestAnimationFrame(this._loop);
    }

    // ---------------- input plumbing ----------------
    _bindFirstGesture() {
      const go = () => {
        if (this.audioReady) return;
        FCG.Audio.init();
        FCG.Audio.startMusic();
        this.audioReady = true;
      };
      window.addEventListener("pointerdown", go, { once: false });
      window.addEventListener("keydown", go, { once: false });
    }

    _bindPointer() {
      const handler = (e) => {
        const p = this._toLogical(e);
        if (p) this.pointerClick = p;
      };
      this.canvas.addEventListener("pointerdown", handler);
    }

    _toLogical(e) {
      const rect = this.canvas.getBoundingClientRect();
      const cx = e.clientX != null ? e.clientX : (e.touches && e.touches[0] && e.touches[0].clientX);
      const cy = e.clientY != null ? e.clientY : (e.touches && e.touches[0] && e.touches[0].clientY);
      if (cx == null) return null;
      const x = ((cx - rect.left) / rect.width) * FCG.W;
      const y = ((cy - rect.top) / rect.height) * FCG.H;
      return { x, y };
    }

    _hit(b, p) { return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; }

    _selMove(dir) {
      if (!this.buttons.length) return;
      let i = this.buttons.findIndex((b) => b.id === this.sel);
      if (i < 0) i = 0;
      i = (i + dir + this.buttons.length) % this.buttons.length;
      this.sel = this.buttons[i].id;
      FCG.Audio.sfx("select");
    }

    // ---------------- main loop ----------------
    _loop(ts) {
      let dt = (ts - this.last) / 1000;
      this.last = ts;
      if (dt > 0.1) dt = 0.1;
      const scale = (this.state === "fight") ? this.fx.timeScale : 1;
      this.acc += dt * scale;
      let guard = 0;
      while (this.acc >= STEP && guard < 5) { this._step(); this.acc -= STEP; guard++; }
      this._render();
      requestAnimationFrame(this._loop);
    }

    _step() {
      this.t++;
      this.fx.update(STEP);
      if (this.announceT > 0) this.announceT--;

      switch (this.state) {
        case "title": case "howto": case "select": case "result": case "pause":
          this._stepMenu();
          break;
        case "vs":
          this.vsT--;
          if (this.vsT <= 0) { this._enterFight(); }
          break;
        case "fight":
          this._stepFight();
          break;
      }
      FCG.Input.postUpdate();
    }

    _stepMenu() {
      // pointer
      if (this.pointerClick) {
        const p = this.pointerClick; this.pointerClick = null;
        for (const b of this.buttons) {
          if (this._hit(b, p)) { this.sel = b.id; this._activate(b.id); break; }
        }
      } else this.pointerClick = null;

      const I = FCG.Input;
      if (I.pressed(0, "up") || I.pressed(0, "left")) this._selMove(-1);
      if (I.pressed(0, "down") || I.pressed(0, "right")) this._selMove(1);
      if (I.menuConfirm()) this._activate(this.sel);
      if (I.menuBack()) this._handleBack();
    }

    _handleBack() {
      if (this.state === "howto") this.setState("title");
      else if (this.state === "select") {
        if (this.mode === "versus" && this.selectWho === 1) { this.selectWho = 0; }
        else this.setState("title");
      } else if (this.state === "pause") this._activate("resume");
      else if (this.state === "result") this.setState("title");
    }

    // ---------------- button actions ----------------
    _activate(id) {
      FCG.Audio.sfx("confirm");
      switch (id) {
        case "arcade": this._startArcade(); break;
        case "versus": this._startVersus(); break;
        case "howto": this.setState("howto"); break;
        case "back": this._handleBack(); break;
        case "soundtoggle": case "togglesound": {
          const on = FCG.Audio.toggleMusic();
          if (on && this.audioReady) FCG.Audio.startMusic();
          break;
        }
        case "selconfirm": this._confirmSelect(); break;
        case "resume": this.state = this.prevState || "fight"; this._toggleTouch(); break;
        case "quit": this.setState("title"); FCG.Audio.startMusic(); break;
        case "menu": this.setState("title"); FCG.Audio.startMusic(); break;
        case "rematch": this._beginMatch(); break;
        case "next": this._nextLadder(); break;
        default:
          if (id && id.indexOf("char_") === 0) {
            const i = parseInt(id.slice(5), 10);
            if (this.charCursor === i) this._confirmSelect();
            else { this.charCursor = i; FCG.Audio.sfx("select"); }
          }
      }
    }

    // ---------------- flow ----------------
    setState(s) {
      this.prevState = this.state;
      this.state = s;
      this.buttons = [];
      if (s === "title") { this.sel = "arcade"; }
      if (s === "howto") this.sel = "back";
      if (s === "select") { this.sel = "char_" + this.charCursor; }
      if (s === "result") { this.sel = (this.mode === "arcade" && this.playerWonMatch && !this.arcadeComplete) ? "next" : "rematch"; }
      if (s === "pause") this.sel = "resume";
      this._toggleTouch();
    }

    _toggleTouch() {
      const tc = document.getElementById("touch-controls");
      if (!tc) return;
      const coarse = (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) || FCG.Input.touchActive;
      if (this.state === "fight" && coarse) tc.classList.remove("hidden");
      else tc.classList.add("hidden");
    }

    _startArcade() {
      this.mode = "arcade";
      this.selectWho = 0;
      this.charCursor = 0;
      this.setState("select");
    }
    _startVersus() {
      this.mode = "versus";
      this.selectWho = 0;
      this.charCursor = 0;
      this.setState("select");
    }

    hoverChar() { return FCG.CHARACTERS[this.charCursor]; }

    _confirmSelect() {
      const chosen = FCG.CHARACTERS[this.charCursor].id;
      if (this.mode === "arcade") {
        this.pick1Id = chosen;
        this.ladderList = FCG.LADDER.filter((x) => x !== chosen);
        this.ladderIndex = 0;
        this.pick2Id = this.ladderList[0];
        this._beginMatch();
      } else {
        if (this.selectWho === 0) {
          this.pick1Id = chosen;
          this.selectWho = 1;
          this.charCursor = (this.charCursor + 1) % FCG.CHARACTERS.length;
          this.sel = "char_" + this.charCursor;
          FCG.Audio.sfx("confirm");
        } else {
          this.pick2Id = chosen;
          this._beginMatch();
        }
      }
    }

    _beginMatch() {
      this.pick1 = FCG.getCharacter(this.pick1Id);
      this.pick2 = FCG.getCharacter(this.pick2Id);

      const c0 = { type: "human", player: 0 };
      let c1;
      if (this.mode === "versus") c1 = { type: "human", player: 1 };
      else c1 = new FCG.AIController(FCG.clamp(0.35 + this.ladderIndex * 0.11, 0.35, 1));

      this.fighters = [
        new FCG.Fighter(this.pick1Id, 0, c0),
        new FCG.Fighter(this.pick2Id, 1, c1),
      ];
      this.wins = [0, 0];
      this.round = 0;
      this.matchWinner = null;
      this.playerWonMatch = false;
      this.arcadeComplete = false;

      const themeIdx = this.mode === "arcade" ? this.ladderIndex % FCG.STAGES.length : FCG.randint(0, FCG.STAGES.length - 1);
      this.stage.setTheme(FCG.STAGES[themeIdx]);

      this.state = "vs";
      this.vsT = 120;
      this._toggleTouch();
      FCG.Audio.startMusic(160);
    }

    _enterFight() {
      this.state = "fight";
      this.round = 0;
      this._toggleTouch();
      this._startRound();
    }

    _startRound() {
      this.round++;
      this.fx.reset();
      this.fighters[0].reset(300, 1);
      this.fighters[1].reset(660, -1);
      this.fighters[0].wins = this.wins[0];
      this.fighters[1].wins = this.wins[1];
      this.fighters.forEach((f) => { f.intro = 80; f._oppSwing = -1; f._ballSwing = -1; });
      this.ball.reset(FCG.W / 2);
      this.timer = 60;
      this.phase = "ready";
      this.readyT = 84;
      this.koT = 0;
      this.hitstop = 0;
      this.roundWinner = -1;
      this._announce("ROUND " + this.round, this.round >= this.roundsToWin ? "FINAL" : "", "#ffd23f", 84);
      FCG.Audio.sfx("round");
    }

    _announce(text, sub, color, frames) {
      this.announceText = text;
      this.announceSub = sub || "";
      this.announceColor = color || "#fff";
      this.announceT = frames || 70;
      this.announceTotal = this.announceT;
    }

    cinematic() {
      this.hitstop = 10;
      this.fx.addShake(8);
      this.fx.slowmo(22, 0.4);
    }

    _stepFight() {
      if (FCG.Input.consumePause()) {
        if (this.phase === "fight" || this.phase === "ready") { this.setState("pause"); return; }
      }

      if (this.hitstop > 0) { this.hitstop--; return; }

      const f0 = this.fighters[0], f1 = this.fighters[1];

      if (this.phase === "ready") {
        this.readyT--;
        if (this.readyT === 40) { this._announce("FIGHT!", "", "#ff3b54", 40); FCG.Audio.sfx("fight"); FCG.Audio.sfx("whistle"); FCG.Audio.sfx("cheer"); }
        if (this.readyT <= 0) this.phase = "fight";
        f0.update(f1, this.ball, this);
        f1.update(f0, this.ball, this);
        this.ball.update(STEP);
        return;
      }

      if (this.phase === "ko") {
        this.koT--;
        f0.update(f1, this.ball, this);
        f1.update(f0, this.ball, this);
        this.ball.update(STEP);
        if (this.koT <= 0) this._resolveRound(this.roundWinner);
        return;
      }

      if (this.phase === "timeover") {
        this.koT--;
        f0.update(f1, this.ball, this);
        f1.update(f0, this.ball, this);
        this.ball.update(STEP);
        if (this.koT <= 0) this._resolveRound(this.roundWinner);
        return;
      }

      // ---- live fight ----
      this.timer -= STEP;
      if (this.timer <= 0) { this.timer = 0; this._timeOver(); return; }

      f0.update(f1, this.ball, this);
      f1.update(f0, this.ball, this);
      this.ball.update(STEP);

      this._separate(f0, f1);
      this._resolveCombat(f0, f1);
      this._resolveCombat(f1, f0);
      this._resolveBallReflect(f0);
      this._resolveBallReflect(f1);
      this._resolveBallHit(f0);
      this._resolveBallHit(f1);

      if (f0.hp <= 0 || f1.hp <= 0) this._startKO(f0, f1);
    }

    _separate(a, b) {
      const minSep = 42;
      const d = b.x - a.x;
      if (Math.abs(d) < minSep && a.onGround && b.onGround) {
        const push = (minSep - Math.abs(d)) / 2;
        const s = FCG.sign(d) || 1;
        a.x -= s * push; b.x += s * push;
        a.x = FCG.clamp(a.x, FCG.LWALL, FCG.RWALL);
        b.x = FCG.clamp(b.x, FCG.LWALL, FCG.RWALL);
      }
    }

    // melee attack of att vs def, and att's hitbox vs ball
    _resolveCombat(att, def) {
      const hb = att.hitbox;
      if (!hb) return;
      // vs opponent (swing-tracked for multi-hit supers)
      if (att._oppSwing !== hb.swingId) {
        if (FCG.aabb(hb, def.hurtbox())) {
          const r = def.takeHit(hb, att, false);
          if (r) {
            att._oppSwing = hb.swingId;
            this.hitstop = Math.max(this.hitstop, hb.super ? 8 : (r === "blocked" ? 2 : 4));
          }
        }
      }
      // vs ball
      if (att._ballSwing !== hb.swingId && !(att.action && att.action.skill && att.hitBall)) {
        if (FCG.circleBox(this.ball.x, this.ball.y, this.ball.r + 4, hb)) {
          this.ball.nudge(att.index, att.facing, hb.ballPower, hb.ballVy, hb.curve);
          if (hb.super) this.ball.super = true;
          att._ballSwing = hb.swingId;
          att.gainMeter(3);
          this.fx.hitSpark(this.ball.x, this.ball.y, "#ffffff", false);
        }
      }
    }

    _resolveBallReflect(f) {
      if (f.reflectTimer <= 0) return;
      const b = this.ball;
      if (!b.dangerous()) return;
      if (b.owner === f.index && b.ownerTimer > 0) return;
      const toward = FCG.sign(f.x - b.x) === FCG.sign(b.vx);
      const near = FCG.dist(b.x, b.y, f.x, f.y - 70) < 90;
      if (toward && near) {
        b.reflect(f.index, f.facing, 1.4);
        f.gainMeter(6);
        this.fx.hitSpark(b.x, b.y, f.char.skill.color, true);
        this.fx.text(b.x, b.y - 30, "ROULETTE!", { color: f.char.skill.color, size: 20, life: 30 });
      }
    }

    _resolveBallHit(f) {
      const b = this.ball;
      if (!b.dangerous()) return;
      if (b.owner === f.index && b.ownerTimer > 0) return;
      if (b.hitCooldown > 0) return;
      if (!FCG.circleBox(b.x, b.y, b.r + 2, f.hurtbox())) return;

      const sp = b.speed();
      const dmg = FCG.clamp((sp - 6) * 1.25, 5, 30) * (b.super ? 1.45 : 1);
      let type = "mid";
      if (b.y > f.y - 46) type = "low";
      else if (b.y < f.y - 92) type = "high";
      const pseudo = {
        dmg, kb: FCG.clamp(sp * 0.5, 4, 13), type,
        launch: (type === "high" && sp > 16) ? -7 : 0,
        unblock: false, super: b.super,
      };
      const attacker = (b.owner >= 0 && b.owner !== f.index) ? this.fighters[b.owner] : this.fighters[1 - f.index];
      const res = f.takeHit(pseudo, attacker, true);
      if (res === false) return;

      // ball reaction
      b.hitCooldown = 14;
      if (res === "blocked") {
        b.vx = FCG.sign(attacker.x - f.x) * Math.max(8, Math.abs(b.vx) * 0.7);
        b.vy = b.vy * 0.5 - 3;
        b.owner = f.index;
        b.ownerTimer = 8;
      } else {
        b.vx *= -0.45;
        b.vy = b.vy * 0.4 - 4;
        b.super = false;
        b.owner = -1;
        this.hitstop = Math.max(this.hitstop, b.super ? 8 : 5);
        if (sp > 16) this.fx.slowmo(8, 0.5);
      }
    }

    _startKO(f0, f1) {
      this.phase = "ko";
      this.koT = 130;
      let widx;
      if (f0.hp <= 0 && f1.hp <= 0) widx = -1;
      else if (f0.hp <= 0) widx = 1;
      else widx = 0;
      this.roundWinner = widx;
      this.fx.slowmo(60, 0.28);
      this.fx.addShake(16);
      this.fx.addFlash(0.6, "#fff");
      this._announce("K.O.!", "", "#ff3b54", 130);
      FCG.Audio.sfx("cheer");
    }

    _timeOver() {
      this.phase = "timeover";
      this.koT = 110;
      const f0 = this.fighters[0], f1 = this.fighters[1];
      let widx = -1;
      if (f0.hp > f1.hp) widx = 0;
      else if (f1.hp > f0.hp) widx = 1;
      this.roundWinner = widx;
      this._announce("TIME OVER", widx < 0 ? "DRAW" : this.fighters[widx].char.name + " WINS", "#ffd23f", 110);
      FCG.Audio.sfx("whistle");
    }

    _resolveRound(widx) {
      if (widx >= 0) {
        this.wins[widx]++;
        this.fighters[widx].wins = this.wins[widx];
      }
      if (widx >= 0 && this.wins[widx] >= this.roundsToWin) {
        this._endMatch(widx);
      } else {
        this._startRound();
      }
    }

    _endMatch(widx) {
      this.matchWinner = widx >= 0 ? this.fighters[widx] : null;
      if (widx >= 0) this.fighters[widx].setWin();
      if (this.mode === "arcade") {
        this.playerWonMatch = widx === 0;
        if (this.playerWonMatch && this.ladderIndex + 1 >= this.ladderList.length) this.arcadeComplete = true;
      }
      this.fx.addFlash(0.5, "#ffd23f");
      FCG.Audio.sfx("cheer");
      this.setState("result");
    }

    _nextLadder() {
      this.ladderIndex++;
      this.pick2Id = this.ladderList[this.ladderIndex];
      this._beginMatch();
    }

    // ---------------- render ----------------
    _render() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, FCG.W, FCG.H);

      // keep SUPER button glow in sync
      this._syncSuperBtn();

      switch (this.state) {
        case "title": this.ui.drawTitle(ctx, this, this.t); break;
        case "howto": this.ui.drawHowTo(ctx, this, this.t); break;
        case "select": this.ui.drawSelect(ctx, this, this.t); break;
        case "vs": this.ui.drawVS(ctx, this, this.t); break;
        case "fight": this._drawFight(ctx); break;
        case "pause": this._drawFight(ctx); this.ui.drawPause(ctx, this); break;
        case "result": this._drawFight(ctx); this.ui.drawResult(ctx, this, this.t); break;
      }
    }

    _drawFight(ctx) {
      ctx.save();
      const sh = this.fx.shakeOffset();
      ctx.translate(sh.x, sh.y);
      this.stage.draw(ctx, this.t);
      // draw fighters (lower y first for slight depth)
      const order = this.fighters.slice().sort((a, b) => a.y - b.y);
      order.forEach((f) => f.draw(ctx));
      this.ball.draw(ctx);
      this.fx.draw(ctx);
      ctx.restore();

      this.fx.drawFlash(ctx);
      this.ui.drawHUD(ctx, this);
      this.ui.drawAnnounce(ctx, this);
    }

    _syncSuperBtn() {
      const btn = document.querySelector(".act-super");
      if (!btn) return;
      const ready = this.state === "fight" && this.fighters[0] && this.fighters[0].meter >= 100;
      btn.classList.toggle("ready", !!ready);
    }
  }

  FCG.Game = Game;

  // boot
  window.addEventListener("DOMContentLoaded", () => {
    const canvas = document.getElementById("game");
    FCG.game = new Game(canvas);
  });
})();
