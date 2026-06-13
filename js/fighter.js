/* ===========================================================
   fighter.js — the playable footballer-fighter.
   State machine, melee + ball-skill combat, supers, and a small
   procedural skeletal renderer (no art assets).
   =========================================================== */
(function () {
  "use strict";
  const FCG = (window.FCG = window.FCG || {});

  const MAXHP = 130;
  const GY = FCG.GROUND;

  // Melee attack frame-data. hy/hh are relative to the fighter's feet (y).
  const ATTACKS = {
    jab:   { startup: 3, active: 3, recovery: 8,  dmg: 4, reach: 48, hy: -98,  hh: 30, kb: 2.6, launch: 0, type: "mid",  ballPower: 9,  ballVy: -2, meter: 4, sfx: "punch" },
    punch: { startup: 4, active: 4, recovery: 9,  dmg: 5, reach: 52, hy: -102, hh: 34, kb: 3.2, launch: 0, type: "mid",  ballPower: 11, ballVy: -3, meter: 5, sfx: "punch" },
    kick:  { startup: 8, active: 6, recovery: 16, dmg: 9, reach: 64, hy: -92,  hh: 44, kb: 6,   launch: 0, type: "mid",  ballPower: 18, ballVy: -5, meter: 7, sfx: "kick" },
    low:   { startup: 7, active: 5, recovery: 15, dmg: 7, reach: 60, hy: -32,  hh: 30, kb: 4,   launch: 0, type: "low",  ballPower: 16, ballVy: -1, meter: 6, sfx: "kick", knockdown: 0.4 },
    air:   { startup: 3, active: 7, recovery: 6,  dmg: 8, reach: 56, hy: -150, hh: 60, kb: 5,   launch: 0, type: "high", ballPower: 21, ballVy: 7,  meter: 7, sfx: "header", airborne: true },
  };

  // Skill (signature) shot parameters by type.
  const SKILL_SHOT = {
    curve:   { power: 18, vy: -5,  curve: 0.17 },
    rocket:  { power: 26, vy: -1,  curve: 0 },
    lob:     { power: 9,  vy: -15, curve: 0 },
    low:     { power: 20, vy: 0,   curve: 0 },
    reflect: { power: 16, vy: -4,  curve: 0 },
    charge:  { power: 23, vy: -6,  curve: 0 },
  };
  const SKILL_ATTACK = {
    curve:   { startup: 9,  active: 6,  recovery: 20, dmg: 6,  reach: 72, hy: -100, hh: 54, kb: 5,  type: "mid",  sfx: "kick" },
    rocket:  { startup: 11, active: 6,  recovery: 22, dmg: 6,  reach: 72, hy: -96,  hh: 50, kb: 5,  type: "mid",  sfx: "kick" },
    lob:     { startup: 8,  active: 8,  recovery: 22, dmg: 7,  reach: 64, hy: -150, hh: 120, kb: 6, launch: -7, type: "high", sfx: "kick" },
    low:     { startup: 7,  active: 6,  recovery: 18, dmg: 6,  reach: 70, hy: -34,  hh: 32, kb: 4,  type: "low",  sfx: "kick" },
    reflect: { startup: 5,  active: 11, recovery: 16, dmg: 8,  reach: 62, hy: -120, hh: 96, kb: 6,  type: "mid",  sfx: "whoosh", reflect: true },
    charge:  { startup: 9,  active: 16, recovery: 24, dmg: 18, reach: 66, hy: -126, hh: 100, kb: 11, launch: -6, type: "high", sfx: "header", dash: 9, armor: true },
  };

  class Fighter {
    constructor(charId, index, controller) {
      this.char = FCG.getCharacter(charId);
      this.c = this.char.colors;
      this.index = index;        // 0 = left/P1, 1 = right/P2
      this.controller = controller; // {type:'human', player} or AIController

      // derived stats
      const s = this.char.stats;
      this.walkSpeed = 2.0 + s.speed * 0.22;
      this.backSpeed = this.walkSpeed * 0.7;
      this.jumpVel = -(11.5 + s.jump * 0.45);
      this.dmgMul = 0.82 + s.power * 0.035;
      this.defMul = 1 - s.defense * 0.028;
      this.kbResist = FCG.clamp(1.15 - s.weight * 0.05, 0.5, 1.1);

      this.reset(index === 0 ? 300 : 660, index === 0 ? 1 : -1);
    }

    reset(x, facing) {
      this.x = x;
      this.y = GY;
      this.vx = 0;
      this.vy = 0;
      this.facing = facing;
      this.onGround = true;
      this.crouch = false;
      this.state = "idle";
      this.action = null;
      this.actionName = null;
      this.atimer = 0;
      this.swingId = 0;
      this.hitOpp = false;
      this.hitBall = false;
      this.hitbox = null;
      this.hp = MAXHP;
      this.maxHp = MAXHP;
      this.ghost = MAXHP;       // recoverable-health ghost bar
      this.meter = 0;
      this.hitstun = 0;
      this.blockstun = 0;
      this.invuln = 0;
      this.armor = 0;
      this.knocked = false;
      this.getup = 0;
      this.skillCd = 0;
      this.reflectTimer = 0;
      this.dashTimer = 0;
      this.superType = null;
      this.superTimer = 0;
      this.combo = 0;
      this.comboTimer = 0;
      this.animT = 0;
      this.rage = false;
      this.flashHurt = 0;
      this.facingLock = false;
      this.wins = 0;
      this.intro = 0;
      this.win = false;
      this.winT = 0;
    }

    // ---------------- intent gathering ----------------
    gatherIntent(opp, ball, game) {
      if (this.controller && this.controller.type === "human") {
        const p = this.controller.player;
        const I = FCG.Input;
        return {
          hLeft: I.held(p, "left"), hRight: I.held(p, "right"),
          hUp: I.held(p, "up"), hDown: I.held(p, "down"),
          hBlock: I.held(p, "block"),
          pPunch: I.pressed(p, "punch"), pKick: I.pressed(p, "kick"),
          pSkill: I.pressed(p, "skill"), pSuper: I.pressed(p, "super"),
          pUp: I.pressed(p, "up"),
        };
      }
      if (this.controller && this.controller.decide) {
        return this.controller.decide(this, opp, ball, game);
      }
      return { hLeft: false, hRight: false, hUp: false, hDown: false, hBlock: false };
    }

    busy() {
      return this.state === "attack" || this.state === "hitstun" || this.state === "knockdown" || this.state === "ko" || this.state === "super" || this.getup > 0;
    }

    // ---------------- main update ----------------
    update(opp, ball, game) {
      this.animT += 1;
      if (this.skillCd > 0) this.skillCd--;
      if (this.invuln > 0) this.invuln--;
      if (this.flashHurt > 0) this.flashHurt--;
      if (this.comboTimer > 0) { this.comboTimer--; if (this.comboTimer === 0) this.combo = 0; }

      // ghost (recoverable) bar drains toward real hp
      if (this.ghost > this.hp) this.ghost = Math.max(this.hp, this.ghost - 0.4);
      else this.ghost = this.hp;

      this.rage = this.hp <= this.maxHp * 0.28 && this.hp > 0;

      if (this.state === "ko") { this._physics(); return; }
      if (this.win) { this.winT++; this._physics(); return; }
      if (this.intro > 0) { this.intro--; this._physics(); return; }

      const frozen = game.hitstop > 0;
      const intent = frozen ? null : this.gatherIntent(opp, ball, game);

      // auto-face opponent when neutral & grounded
      if (this.onGround && (this.state === "idle" || this.state === "walk") && !this.facingLock) {
        this.facing = opp.x >= this.x ? 1 : -1;
      }

      if (this.hitstun > 0) {
        this.hitstun--;
        if (this.hitstun === 0 && this.onGround && !this.knocked) this.state = "idle";
      }
      if (this.blockstun > 0) this.blockstun--;
      if (this.getup > 0) {
        this.getup--;
        if (this.getup === 0) { this.knocked = false; this.state = "idle"; }
      }

      if (!frozen && this.state === "super") this._updateSuper(opp, ball, game);
      else if (!frozen && this.state === "attack") this._updateAttack(opp, ball, game);
      else if (!frozen && intent && this.hitstun <= 0 && this.blockstun <= 0 && this.getup <= 0 && !this.knocked) {
        this._control(intent, opp, ball, game);
      }

      this._physics();
    }

    _control(I, opp, ball, game) {
      // super
      if (I.pSuper && this.meter >= 100 && this.onGround) { this._startSuper(opp, ball, game); return; }

      // attacks
      if (!this.onGround) {
        if (I.pPunch || I.pKick) { this._startAttack("air"); return; }
      } else {
        if (I.pSkill && this.skillCd <= 0) { this._startSkill(opp, ball, game); return; }
        if (this.crouch) {
          if (I.pKick) { this._startAttack("low"); return; }
          if (I.pPunch) { this._startAttack("jab"); return; }
        } else {
          if (I.pKick) { this._startAttack("kick"); return; }
          if (I.pPunch) { this._startAttack("punch"); return; }
        }
      }

      // blocking
      const blocking = I.hBlock && this.onGround;
      if (blocking) {
        this.state = "block";
        this.crouch = I.hDown;
        this.vx *= 0.6;
        return;
      }

      // jump
      if ((I.pUp || I.hUp) && this.onGround && this.state !== "crouchHold") {
        this.vy = this.jumpVel;
        this.onGround = false;
        this.state = "jump";
        FCG.Audio.sfx("jump");
        FCG.effects && FCG.effects.dust(this.x, GY);
      }

      // crouch
      this.crouch = I.hDown && this.onGround;

      // horizontal movement
      let move = 0;
      if (I.hLeft) move -= 1;
      if (I.hRight) move += 1;
      if (this.onGround && this.crouch) move = 0;

      if (move !== 0 && !this.crouch) {
        const towardOpp = FCG.sign(opp.x - this.x);
        const spd = move === towardOpp ? this.walkSpeed : this.backSpeed;
        this.vx = move * spd;
        if (this.onGround) this.state = "walk";
      } else {
        if (this.onGround) {
          this.vx *= 0.55;
          if (Math.abs(this.vx) < 0.1) this.vx = 0;
          if (this.state === "walk" || this.state === "block") this.state = "idle";
        }
      }
      if (!this.onGround && this.state !== "attack") {
        // light air control
        if (move !== 0) this.vx = FCG.clamp(this.vx + move * 0.4, -this.walkSpeed * 1.3, this.walkSpeed * 1.3);
      }
    }

    // ---------------- attacks ----------------
    _startAttack(name, custom) {
      this.actionName = name;
      this.action = custom || Object.assign({}, ATTACKS[name]);
      this.state = "attack";
      this.atimer = 0;
      this.swingId++;
      this.hitOpp = false;
      this.hitBall = false;
      this.hitbox = null;
      this.facingLock = true;
      if (this.action.armor) this.armor = this.action.startup + this.action.active;
      if (this.action.dash) this.dashTimer = this.action.active;
      FCG.Audio.sfx("whoosh");
    }

    _startSkill(opp, ball, game) {
      const type = this.char.skill.type;
      const atk = Object.assign({ skill: true, skillType: type }, SKILL_ATTACK[type]);
      atk.dmg = atk.dmg || 6;
      atk.ballShot = SKILL_SHOT[type];
      atk.meter = 4;
      this.skillCd = 46;
      this._startAttack("skill", atk);
      if (type === "reflect") this.reflectTimer = atk.startup + atk.active;
      FCG.Audio.sfx(atk.sfx || "kick");
    }

    _updateAttack(opp, ball, game) {
      const a = this.action;
      this.atimer++;
      const start = a.startup, act = a.startup + a.active, end = a.startup + a.active + a.recovery;

      // forward dash on charge-type
      if (a.dash && this.atimer <= act && this.atimer > start) {
        this.vx = this.facing * a.dash;
      } else if (this.onGround && this.atimer > start) {
        this.vx *= 0.7;
      }

      // active window: expose hitbox + perform ball shot once
      if (this.atimer > start && this.atimer <= act) {
        this.hitbox = this._makeHitbox(a);
        if (a.skill && !this.hitBall && a.ballShot) {
          this._trySkillShot(ball, a);
        }
      } else {
        this.hitbox = null;
      }

      if (this.reflectTimer > 0) this.reflectTimer--;
      if (this.armor > 0) this.armor--;

      if (this.atimer >= end) {
        this.state = this.onGround ? "idle" : "jump";
        this.action = null;
        this.actionName = null;
        this.hitbox = null;
        this.facingLock = false;
      }
    }

    _trySkillShot(ball, a) {
      // strike the ball if it is within reach in front of the striker
      const sp = this._strikePoint(a.skillType === "lob" || a.skillType === "charge");
      const reach = a.skillType === "low" ? 130 : 120;
      const dx = (ball.x - sp.x) * this.facing;
      const dy = Math.abs(ball.y - sp.y);
      if (dx > -30 && dx < reach && dy < 95) {
        const shot = a.ballShot;
        ball.strike(this.index, this.facing, {
          power: shot.power, vy: shot.vy, curve: shot.curve * this.facing,
          ownerImmune: 10, sfx: a.sfx,
        });
        this.hitBall = true;
        this.meter = Math.min(100, this.meter + 6);
        FCG.effects && FCG.effects.hitSpark(ball.x, ball.y, this.char.skill.color, true);
        FCG.effects && FCG.effects.text(ball.x, ball.y - 30, this.char.skill.name + "!", { color: this.char.skill.color, size: 20, life: 36 });
      }
    }

    _makeHitbox(a) {
      const reach = a.reach;
      const top = this.y + a.hy;
      const x = this.facing > 0 ? this.x + 12 : this.x - 12 - reach;
      return {
        x, y: top, w: reach, h: a.hh,
        dmg: a.dmg, kb: a.kb || 4, launch: a.launch || 0, type: a.type || "mid",
        ballPower: a.ballPower || 14, ballVy: a.ballVy != null ? a.ballVy : -4, curve: a.curve || 0,
        unblock: a.unblock || false, super: a.super || false, swingId: this.swingId,
      };
    }

    _strikePoint(high) {
      if (high || !this.onGround) return { x: this.x + this.facing * 22, y: this.y - 118 };
      return { x: this.x + this.facing * 42, y: this.y - 42 };
    }

    // ---------------- supers ----------------
    _startSuper(opp, ball, game) {
      this.meter = 0;
      this.state = "super";
      this.superType = this.char.super.type;
      this.superTimer = 0;
      this.invuln = 70;
      this.facingLock = true;
      this.facing = opp.x >= this.x ? 1 : -1;
      game.cinematic(this, opp);
      FCG.Audio.sfx("super");
      FCG.effects.addFlash(0.7, this.char.super.color);
      FCG.effects.text(FCG.W / 2, 180, this.char.super.name, { color: this.char.super.color, size: 50, life: 70, scaleIn: true });
    }

    _updateSuper(opp, ball, game) {
      this.superTimer++;
      const T = this.superTimer;
      const type = this.superType;
      const col = this.char.super.color;

      // Aura particles
      if (T % 2 === 0) FCG.effects.burst(this.x, this.y - 60, 2, { color: col, speed: 4, life: 18, grav: -0.1 });

      switch (type) {
        case "homing": { // La Pausa — bring ball, fire homing super
          if (T === 14) {
            ball.x = this.x + this.facing * 30; ball.y = this.y - 60; ball.vx = 0; ball.vy = 0;
          }
          if (T === 22) {
            ball.strike(this.index, this.facing, { power: 22, vy: -5, super: true, ownerImmune: 12 });
            ball.homing = { tx: () => opp.x, ty: () => opp.y - 60, str: 0.9, time: 70 };
          }
          if (T >= 60) this._endSuper();
          break;
        }
        case "meteor": { // Siuuu Bomb — leap then meteor down on opponent
          if (T === 6) { this.vy = -17; this.onGround = false; }
          if (T === 30) {
            ball.x = opp.x; ball.y = 40; ball.vx = 0; ball.vy = 26; ball.super = true; ball.owner = this.index; ball.ownerTimer = 4;
            FCG.effects.text(opp.x, 70, "SIUUU!", { color: col, size: 34, life: 30 });
          }
          if (T >= 60) this._endSuper();
          break;
        }
        case "volley": { // Jogo Bonito — huge bicycle lob super
          if (T === 16) {
            ball.x = this.x + this.facing * 24; ball.y = this.y - 70;
            ball.strike(this.index, this.facing, { power: 13, vy: -16, super: true, ownerImmune: 12 });
          }
          if (T >= 54) this._endSuper();
          break;
        }
        case "dribble": { // Goal of the Century — invulnerable dashing rush
          if (T < 36) {
            this.vx = this.facing * 9;
            this.hitbox = this._makeHitbox({ reach: 70, hy: -110, hh: 100, dmg: 7, kb: 5, type: "mid", ballPower: 16, ballVy: -4, super: true });
            this.hitbox.swingId = 1000 + (T % 3); // multi-hit
            if (T % 6 === 0) FCG.effects.hitSpark(this.x + this.facing * 30, this.y - 60, col, false);
          } else { this.hitbox = null; this._endSuper(); }
          break;
        }
        case "headbutt": { // Coup de Boule — dash, then huge close headbutt
          if (T < 20) this.vx = this.facing * (Math.abs(opp.x - this.x) > 110 ? 10 : 0);
          if (T === 24) {
            this.hitbox = this._makeHitbox({ reach: 80, hy: -130, hh: 120, dmg: 40, kb: 14, launch: -10, type: "mid", ballPower: 24, ballVy: -8, super: true });
            this.hitbox.swingId = 2000;
            this.hitOpp = false;
          }
          if (T > 30) this.hitbox = null;
          if (T >= 50) this._endSuper();
          break;
        }
        case "blitz": { // Blitzkrieg — armored charge across the pitch
          this.armor = 4;
          if (T < 40) {
            this.vx = this.facing * 11;
            this.hitbox = this._makeHitbox({ reach: 76, hy: -130, hh: 120, dmg: 9, kb: 8, type: "high", ballPower: 22, ballVy: -6, super: true });
            this.hitbox.swingId = 3000 + (T % 4);
            if (T % 5 === 0) FCG.effects.burst(this.x, this.y - 50, 4, { color: col, speed: 5 });
          } else { this.hitbox = null; this._endSuper(); }
          break;
        }
        default:
          if (T >= 40) this._endSuper();
      }
    }

    _endSuper() {
      this.state = this.onGround ? "idle" : "jump";
      this.superType = null;
      this.hitbox = null;
      this.facingLock = false;
      this.armor = 0;
    }

    // ---------------- physics ----------------
    _physics() {
      if (this.dashTimer > 0) this.dashTimer--;
      this.x += this.vx;
      this.y += this.vy;
      if (!this.onGround) this.vy += FCG.GRAVITY;

      // ground
      if (this.y >= GY) {
        if (!this.onGround && this.knocked) {
          // landed from a knockdown -> getup
          this.getup = 26;
          FCG.effects && FCG.effects.dust(this.x, GY);
          FCG.effects && FCG.effects.addShake(4);
        } else if (!this.onGround) {
          FCG.effects && FCG.effects.dust(this.x, GY);
        }
        this.y = GY;
        this.vy = 0;
        if (!this.onGround) {
          this.onGround = true;
          if (this.state === "jump") this.state = "idle";
        }
        if (this.onGround && this.state !== "attack" && this.state !== "super" && this.hitstun <= 0) this.vx *= 0.8;
      } else {
        this.onGround = false;
      }

      // walls
      if (this.x < FCG.LWALL) this.x = FCG.LWALL;
      if (this.x > FCG.RWALL) this.x = FCG.RWALL;
    }

    // ---------------- taking damage ----------------
    hurtbox() {
      const w = 46;
      const h = this.crouch || this.knocked ? 78 : 122;
      return { x: this.x - w / 2, y: this.y - h, w, h };
    }

    canBlockType(type) {
      // standing block stops high/mid; crouch block stops low/mid
      if (type === "low") return this.crouch;
      if (type === "high") return !this.crouch;
      return true; // mid blockable either way
    }

    takeHit(hb, attacker, ballHit) {
      if (this.invuln > 0 || this.state === "ko" || this.win) return false;

      const blocking = (this.state === "block" || this.blockstun > 0) && !hb.unblock;
      const correct = blocking && this.canBlockType(hb.type);

      if (blocking && (correct || !ballHit)) {
        // block (correct stops it; wrong-guard still chips a bit more)
        const chip = hb.dmg * (correct ? 0.12 : 0.3) * (hb.super ? 1.4 : 1);
        this.hp = Math.max(1, this.hp - chip);
        this.blockstun = correct ? 9 : 14;
        this.vx = FCG.sign(this.x - attacker.x) * 2.4;
        FCG.Audio.sfx("block");
        FCG.effects.burst((this.x + attacker.x) / 2, this.y - 70, 5, { color: "#bcd", speed: 4, life: 12 });
        FCG.effects.addShake(2);
        if (attacker) attacker.gainMeter(2);
        this.gainMeter(3);
        return "blocked";
      }

      // armor: absorb but still take damage, no stun
      const armored = this.armor > 0;

      const dmg = hb.dmg * this.defMul * (attacker && attacker.rage ? 1.18 : 1);
      this.hp = Math.max(0, this.hp - dmg);
      this.flashHurt = 6;
      const dir = FCG.sign(this.x - attacker.x) || this.facing * -1;

      if (!armored) {
        const kb = hb.kb * this.kbResist;
        this.vx = dir * kb;
        if (hb.launch) { this.vy = hb.launch; this.onGround = false; this.knocked = true; this.state = "knockdown"; }
        this.hitstun = Math.max(this.hitstun, 12 + Math.round(hb.dmg * 0.5));
        if (!hb.launch) this.state = "hitstun";
        if (hb.type === "low" && hb.knockdown && Math.random() < hb.knockdown) {
          this.vy = -6; this.onGround = false; this.knocked = true; this.state = "knockdown";
        }
      } else {
        this.vx = dir * 1.5;
      }

      // combo bookkeeping on attacker
      if (attacker) {
        if (attacker.comboTimer > 0) attacker.combo++;
        else attacker.combo = 1;
        attacker.comboTimer = 80;
        attacker.gainMeter(ballHit ? 5 : (hb.dmg * 0.7));
      }
      this.gainMeter(dmg * 0.4);

      // effects
      const big = dmg > 12 || ballHit;
      FCG.effects.hitSpark((this.x + attacker.x) / 2, this.y - 70, big ? "#ff5d73" : "#ffd23f", big);
      FCG.effects.addShake(big ? 9 : 5);
      FCG.effects.text(this.x, this.y - 130, "-" + Math.round(dmg), { color: "#ffd23f", size: 18, life: 30, vy: -1.4 });
      FCG.Audio.sfx(ballHit ? "hit" : "hit");

      if (this.hp <= 0) {
        this.hp = 0;
        this._ko(dir, attacker);
        return "ko";
      }
      return "hit";
    }

    _ko(dir, attacker) {
      this.state = "ko";
      this.knocked = true;
      this.onGround = false;
      this.vy = -9;
      this.vx = dir * 5;
      FCG.Audio.sfx("ko");
      FCG.effects.addShake(16);
      FCG.effects.addFlash(0.5, "#fff");
    }

    gainMeter(amt) {
      if (this.win || this.state === "ko") return;
      const before = this.meter;
      this.meter = FCG.clamp(this.meter + amt, 0, 100);
      if (before < 100 && this.meter >= 100) FCG.Audio.sfx("meter");
    }

    setWin() { this.win = true; this.state = "win"; this.winT = 0; this.vx = 0; }

    // ====================================================
    //  RENDER — procedural skeletal footballer
    // ====================================================
    draw(ctx) {
      const c = this.c;
      // ground shadow
      ctx.save();
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = "#000";
      ctx.beginPath();
      const shW = this.crouch ? 34 : 30;
      ctx.ellipse(this.x, GY + 4, shW, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // rage / super aura
      if (this.rage || this.state === "super") {
        ctx.save();
        const auraCol = this.state === "super" ? this.char.super.color : "#ff3b54";
        ctx.globalAlpha = 0.25 + 0.1 * Math.sin(this.animT * 0.3);
        const g = ctx.createRadialGradient(this.x, this.y - 60, 10, this.x, this.y - 60, 80);
        g.addColorStop(0, auraCol);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(this.x, this.y - 60, 60, 90, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.scale(this.facing, 1); // draw facing +x, flip for left

      const P = this._pose();
      const hurtFlash = this.flashHurt > 0 && this.flashHurt % 2 === 0;

      const skin = hurtFlash ? "#ffffff" : c.skin;
      const jersey = c.jersey;
      const shorts = c.shorts;

      // back limbs first (depth)
      this._limb(ctx, P.hip, P.kneeB, P.footB, 11, FCG.shade(c.skin, -0.1), c.sock); // back leg
      this._limb(ctx, P.shoulder, P.elbowB, P.handB, 8, jersey, FCG.shade(skin, 0)); // back arm (sleeve+hand)

      // torso (jersey) — draw as tapered shape hip->shoulder
      this._torso(ctx, P.hip, P.shoulder, jersey, c.jerseyAlt);

      // shorts
      this._shorts(ctx, P.hip, shorts);

      // front leg & arm
      this._limb(ctx, P.hip, P.kneeF, P.footF, 12, FCG.shade(skin, -0.05), c.sock);
      this._limb(ctx, P.shoulder, P.elbowF, P.handF, 8, jersey, skin);

      // head
      this._head(ctx, P.head, skin, c.hair, this.char.hairStyle);

      ctx.restore();

      // facing/rage marker handled in HUD
    }

    _pose() {
      // All coordinates in forward-space; feet at y=0, up is negative.
      const t = this.animT;
      const base = {
        hip: { x: 0, y: -50 },
        shoulder: { x: 2, y: -104 },
        head: { x: 6, y: -120 },
        footF: { x: 14, y: 0 }, kneeF: { x: 12, y: -26 },
        footB: { x: -16, y: 0 }, kneeB: { x: -12, y: -26 },
        handF: { x: 16, y: -84 }, elbowF: { x: 12, y: -92 },
        handB: { x: -10, y: -84 }, elbowB: { x: -8, y: -92 },
      };
      const st = this.state;
      const an = this.action;

      if (this.knocked || st === "ko") {
        const spin = st === "ko" ? 1 : 0.4;
        return {
          hip: { x: 0, y: -22 }, shoulder: { x: -18 * spin, y: -30 }, head: { x: -30 * spin, y: -24 },
          footF: { x: 26, y: -18 }, kneeF: { x: 18, y: -30 }, footB: { x: 18, y: -8 }, kneeB: { x: 10, y: -20 },
          handF: { x: -28, y: -20 }, elbowF: { x: -16, y: -28 }, handB: { x: -20, y: -10 }, elbowB: { x: -10, y: -20 },
        };
      }

      if (st === "win") {
        const b = Math.sin(this.winT * 0.18) * 6;
        return {
          hip: { x: 0, y: -50 }, shoulder: { x: 2, y: -104 }, head: { x: 4, y: -122 + b * 0.3 },
          footF: { x: 16, y: 0 }, kneeF: { x: 12, y: -26 }, footB: { x: -16, y: 0 }, kneeB: { x: -12, y: -26 },
          handF: { x: 10, y: -150 - b }, elbowF: { x: 14, y: -120 }, handB: { x: -8, y: -150 - b }, elbowB: { x: -12, y: -120 },
        };
      }

      if (!this.onGround && st !== "attack") {
        // jump tuck
        return {
          hip: { x: 0, y: -56 }, shoulder: { x: 2, y: -108 }, head: { x: 6, y: -124 },
          footF: { x: 16, y: -18 }, kneeF: { x: 14, y: -40 }, footB: { x: -10, y: -22 }, kneeB: { x: -8, y: -44 },
          handF: { x: 20, y: -96 }, elbowF: { x: 14, y: -100 }, handB: { x: -16, y: -96 }, elbowB: { x: -10, y: -100 },
        };
      }

      if (st === "crouchHold" || this.crouch) {
        return {
          hip: { x: 0, y: -34 }, shoulder: { x: 2, y: -76 }, head: { x: 6, y: -92 },
          footF: { x: 20, y: 0 }, kneeF: { x: 16, y: -20 }, footB: { x: -18, y: 0 }, kneeB: { x: -14, y: -20 },
          handF: { x: 18, y: -60 }, elbowF: { x: 12, y: -66 }, handB: { x: -8, y: -60 }, elbowB: { x: -6, y: -66 },
        };
      }

      if (st === "block") {
        const crouchB = this.crouch;
        const hy = crouchB ? -34 : -50;
        const sy = crouchB ? -76 : -104;
        return {
          hip: { x: -2, y: hy }, shoulder: { x: -4, y: sy }, head: { x: 0, y: sy - 18 },
          footF: { x: 12, y: 0 }, kneeF: { x: 10, y: -24 }, footB: { x: -18, y: 0 }, kneeB: { x: -14, y: -24 },
          handF: { x: 14, y: sy + 10 }, elbowF: { x: 8, y: sy + 6 }, handB: { x: 10, y: sy + 18 }, elbowB: { x: 4, y: sy + 12 },
        };
      }

      if (st === "hitstun") {
        return {
          hip: { x: -4, y: -50 }, shoulder: { x: -10, y: -102 }, head: { x: -16, y: -118 },
          footF: { x: 18, y: 0 }, kneeF: { x: 12, y: -26 }, footB: { x: -14, y: 0 }, kneeB: { x: -10, y: -26 },
          handF: { x: -4, y: -88 }, elbowF: { x: -8, y: -94 }, handB: { x: -18, y: -84 }, elbowB: { x: -14, y: -92 },
        };
      }

      if (st === "attack" && an) {
        const p = FCG.clamp(this.atimer / (an.startup + an.active), 0, 1);
        const ext = Math.sin(FCG.clamp((this.atimer - an.startup) / Math.max(1, an.active), 0, 1) * Math.PI); // 0..1..0
        const name = this.actionName;
        if (name === "kick" || (an.skill && an.skillType !== "lob" && an.skillType !== "reflect" && an.skillType !== "charge")) {
          // front high kick
          const k = ext;
          return {
            hip: { x: -2, y: -50 }, shoulder: { x: -4, y: -104 }, head: { x: 0, y: -120 },
            footF: { x: 20 + 44 * k, y: -30 - 26 * k }, kneeF: { x: 16 + 20 * k, y: -40 },
            footB: { x: -16, y: 0 }, kneeB: { x: -12, y: -26 },
            handF: { x: -8, y: -92 }, elbowF: { x: -2, y: -96 }, handB: { x: -16, y: -88 }, elbowB: { x: -10, y: -94 },
          };
        }
        if (name === "low") {
          const k = ext;
          return {
            hip: { x: 0, y: -40 }, shoulder: { x: 2, y: -92 }, head: { x: 6, y: -108 },
            footF: { x: 24 + 40 * k, y: -6 }, kneeF: { x: 20, y: -22 },
            footB: { x: -18, y: 0 }, kneeB: { x: -14, y: -24 },
            handF: { x: 14, y: -76 }, elbowF: { x: 8, y: -82 }, handB: { x: -8, y: -76 }, elbowB: { x: -6, y: -82 },
          };
        }
        if (name === "air") {
          // overhead header/volley
          const k = ext;
          return {
            hip: { x: 0, y: -56 }, shoulder: { x: 2, y: -110 }, head: { x: 8 + 6 * k, y: -126 },
            footF: { x: 18 + 18 * k, y: -10 }, kneeF: { x: 14, y: -38 }, footB: { x: -12, y: -16 }, kneeB: { x: -8, y: -42 },
            handF: { x: 18, y: -100 }, elbowF: { x: 12, y: -104 }, handB: { x: -16, y: -100 }, elbowB: { x: -10, y: -104 },
          };
        }
        if (an.skillType === "lob") {
          // bicycle kick — legs up & over
          const k = ext;
          return {
            hip: { x: 0, y: -58 - 10 * k }, shoulder: { x: -6, y: -96 }, head: { x: -14 * k, y: -100 + 10 * k },
            footF: { x: 14 + 30 * k, y: -90 - 30 * k }, kneeF: { x: 12 + 14 * k, y: -70 },
            footB: { x: -10 + 10 * k, y: -50 - 20 * k }, kneeB: { x: -6, y: -56 },
            handF: { x: -18, y: -70 + 20 * k }, elbowF: { x: -10, y: -84 }, handB: { x: -22, y: -60 + 20 * k }, elbowB: { x: -14, y: -78 },
          };
        }
        if (an.skillType === "charge" || an.skillType === "reflect") {
          // forward lunge / spin
          const k = ext;
          const lean = an.skillType === "reflect" ? -1 : 1;
          return {
            hip: { x: 4 * lean, y: -50 }, shoulder: { x: 10 * lean + 6 * k, y: -104 }, head: { x: 14 * lean + 8 * k, y: -120 },
            footF: { x: 22, y: 0 }, kneeF: { x: 16, y: -26 }, footB: { x: -20 - 10 * k, y: 0 }, kneeB: { x: -14, y: -24 },
            handF: { x: 18 + 24 * k, y: -100 }, elbowF: { x: 12 + 10 * k, y: -102 }, handB: { x: -10, y: -88 }, elbowB: { x: -6, y: -94 },
          };
        }
        // default: punch (front straight)
        const k = ext;
        return {
          hip: { x: -2, y: -50 }, shoulder: { x: -2, y: -104 }, head: { x: 4, y: -120 },
          footF: { x: 16, y: 0 }, kneeF: { x: 12, y: -26 }, footB: { x: -16, y: 0 }, kneeB: { x: -12, y: -26 },
          handF: { x: 18 + 40 * k, y: -100 }, elbowF: { x: 10 + 16 * k, y: -101 }, handB: { x: -10, y: -86 }, elbowB: { x: -6, y: -92 },
        };
      }

      // idle / walk
      if (st === "walk") {
        const ph = Math.sin(t * 0.3);
        return {
          hip: { x: 0, y: -49 + Math.abs(ph) * 2 }, shoulder: { x: 2, y: -103 }, head: { x: 6, y: -119 },
          footF: { x: 14 + ph * 12, y: -Math.max(0, ph) * 6 }, kneeF: { x: 12 + ph * 6, y: -26 },
          footB: { x: -14 - ph * 12, y: -Math.max(0, -ph) * 6 }, kneeB: { x: -12 - ph * 6, y: -26 },
          handF: { x: 14 - ph * 6, y: -84 }, elbowF: { x: 12, y: -92 },
          handB: { x: -10 + ph * 6, y: -84 }, elbowB: { x: -8, y: -92 },
        };
      }
      // idle breathing
      const bob = Math.sin(t * 0.08) * 1.6;
      base.shoulder.y -= bob * 0.3;
      base.head.y -= bob * 0.3;
      base.handF.y -= bob * 0.2;
      base.handB.y -= bob * 0.2;
      return base;
    }

    _limb(ctx, a, mid, b, w, colUpper, colLower) {
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = colUpper;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(mid.x, mid.y);
      ctx.stroke();
      ctx.strokeStyle = colLower;
      ctx.lineWidth = w * 0.85;
      ctx.beginPath();
      ctx.moveTo(mid.x, mid.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      // boot
      ctx.fillStyle = "#1a1a1a";
      ctx.beginPath();
      ctx.ellipse(b.x + 4, b.y, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    _torso(ctx, hip, sh, jersey, alt) {
      ctx.save();
      const grad = ctx.createLinearGradient(0, sh.y, 0, hip.y);
      grad.addColorStop(0, FCG.shade(jersey, 0.12));
      grad.addColorStop(1, FCG.shade(jersey, -0.12));
      ctx.fillStyle = grad;
      ctx.strokeStyle = FCG.shade(jersey, -0.3);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sh.x - 16, sh.y);
      ctx.lineTo(sh.x + 16, sh.y);
      ctx.lineTo(hip.x + 13, hip.y);
      ctx.lineTo(hip.x - 13, hip.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // number
      ctx.fillStyle = FCG.shade(alt, 0.1);
      ctx.font = "bold 20px Trebuchet MS";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.save();
      ctx.scale(this.facing, 1); // keep number readable regardless of facing
      ctx.fillText(String(this.char.number), 0, (sh.y + hip.y) / 2);
      ctx.restore();
      ctx.restore();
    }

    _shorts(ctx, hip, shorts) {
      ctx.fillStyle = FCG.shade(shorts, 0);
      ctx.strokeStyle = FCG.shade(shorts, -0.3);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(hip.x - 14, hip.y - 4);
      ctx.lineTo(hip.x + 14, hip.y - 4);
      ctx.lineTo(hip.x + 16, hip.y + 14);
      ctx.lineTo(hip.x - 16, hip.y + 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    _head(ctx, head, skin, hair, style) {
      const r = 13;
      // neck
      ctx.strokeStyle = skin;
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(head.x - 2, head.y + r - 2);
      ctx.lineTo(head.x - 4, head.y + r + 8);
      ctx.stroke();
      // face
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(head.x, head.y, r, 0, Math.PI * 2);
      ctx.fill();
      // ear
      ctx.beginPath();
      ctx.arc(head.x - r + 2, head.y + 1, 3, 0, Math.PI * 2);
      ctx.fill();
      // hair
      ctx.fillStyle = hair;
      if (style === "bald") {
        ctx.beginPath();
        ctx.arc(head.x, head.y - 2, r, Math.PI * 1.05, Math.PI * 1.95);
        ctx.fill();
      } else if (style === "buzz") {
        ctx.beginPath();
        ctx.arc(head.x, head.y - 1, r + 1, Math.PI, Math.PI * 2);
        ctx.fill();
      } else if (style === "curly") {
        for (let i = 0; i < 7; i++) {
          const a = Math.PI + (i / 6) * Math.PI;
          ctx.beginPath();
          ctx.arc(head.x + Math.cos(a) * (r - 1), head.y - 4 + Math.sin(a) * (r - 1), 5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // short
        ctx.beginPath();
        ctx.arc(head.x, head.y - 2, r + 1, Math.PI * 0.95, Math.PI * 2.05);
        ctx.fill();
        ctx.fillRect(head.x + r - 6, head.y - 8, 4, 8);
      }
      // eye (facing forward = +x)
      ctx.fillStyle = "#10131a";
      ctx.beginPath();
      ctx.arc(head.x + 5, head.y + 1, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  Fighter.MAXHP = MAXHP;
  FCG.Fighter = Fighter;
})();
