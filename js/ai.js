/* ===========================================================
   ai.js — CPU controller. Produces the same intent object as a
   human so the Fighter logic is identical for both.
   =========================================================== */
(function () {
  "use strict";
  const FCG = (window.FCG = window.FCG || {});

  class AIController {
    constructor(difficulty) {
      this.type = "ai";
      this.diff = FCG.clamp(difficulty, 0.15, 1);
      this.prev = {};       // previous desired action booleans (for edge detect)
      this.attackCd = 0;    // frames before next attack attempt
      this.reactT = 0;      // reaction lag countdown
      this.plan = "approach";
      this.planT = 0;
      this.jumpCd = 0;
    }

    _edge(name, desired) {
      const was = !!this.prev[name];
      this.prev[name] = desired;
      return desired && !was;
    }

    decide(self, opp, ball, game) {
      if (this.attackCd > 0) this.attackCd--;
      if (this.jumpCd > 0) this.jumpCd--;
      if (this.planT > 0) this.planT--;

      const dx = opp.x - self.x;
      const adx = Math.abs(dx);
      const dirOpp = FCG.sign(dx) || 1;
      const bdx = ball.x - self.x;
      const abd = Math.abs(bdx);
      const dirBall = FCG.sign(bdx) || 1;

      let hLeft = false, hRight = false, hUp = false, hDown = false, hBlock = false;
      let wantPunch = false, wantKick = false, wantSkill = false, wantSuper = false;

      const reactMiss = Math.random() > this.diff; // sometimes "doesn't react"

      // ---- Defensive: dangerous ball incoming ----
      const incoming = ball.dangerous() &&
        FCG.sign(ball.vx) === FCG.sign(self.x - ball.x) &&
        Math.abs(ball.x - self.x) < 300;

      const meleeRange = 74;

      if (incoming && !reactMiss) {
        const ballHigh = ball.y < self.y - 95;
        // face the ball
        if (ballHigh && self.onGround && this.jumpCd <= 0 && Math.random() < this.diff * 0.6) {
          // leap to head it back
          hUp = true;
          this.jumpCd = 40;
          if (Math.abs(ball.x - self.x) < 70) wantPunch = true;
        } else if (!self.onGround && Math.abs(ball.x - self.x) < 70) {
          wantPunch = true; // air header
        } else {
          // block; crouch-block low rollers
          hBlock = true;
          if (ball.y > self.y - 50) hDown = true;
          // small chance to sidestep-reflect with skill if available
          if (self.char.skill.type === "reflect" && self.skillCd <= 0 && Math.random() < this.diff * 0.5) {
            wantSkill = true; hBlock = false;
          }
        }
      } else {
        // ---- Offensive / neutral ----
        const ballReachable = abd < 118 && ball.y > self.y - 150 && ball.speed() < 16;

        // Super when charged and reasonably close
        if (self.meter >= 100 && adx < 220 && Math.random() < this.diff * 0.7) {
          wantSuper = true;
        }

        if (ballReachable && this.attackCd <= 0) {
          // line up and strike the ball at the opponent
          if (abd > 64) {
            if (dirBall > 0) hRight = true; else hLeft = true;
          } else {
            // strike: prefer signature skill, else a kick
            if (self.skillCd <= 0 && Math.random() < 0.5 + this.diff * 0.3) wantSkill = true;
            else wantKick = true;
            this.attackCd = 24 - Math.round(this.diff * 10);
          }
        } else if (adx <= meleeRange && self.onGround) {
          // in melee range — mix up
          if (this.attackCd <= 0) {
            const r = Math.random();
            if (r < 0.18) hBlock = true;
            else if (r < 0.5) wantKick = true;
            else if (r < 0.8) wantPunch = true;
            else { wantSkill = self.skillCd <= 0; wantKick = self.skillCd > 0; }
            this.attackCd = 18 - Math.round(this.diff * 8) + FCG.randint(0, 8);
          } else if (Math.random() < 0.04) {
            // occasional retreat hop
            if (dirOpp > 0) hLeft = true; else hRight = true;
          }
        } else {
          // approach the opponent (or contest the ball if it's between us)
          const goToBall = abd < adx && abd < 200;
          const tdir = goToBall ? dirBall : dirOpp;
          if (tdir > 0) hRight = true; else hLeft = true;
          // hop over a slow ground ball occasionally
          if (ball.y > self.y - 30 && abd < 60 && this.jumpCd <= 0 && Math.random() < 0.2) {
            hUp = true; this.jumpCd = 45;
          }
        }
      }

      return {
        hLeft, hRight, hUp, hDown, hBlock,
        pPunch: this._edge("punch", wantPunch),
        pKick: this._edge("kick", wantKick),
        pSkill: this._edge("skill", wantSkill),
        pSuper: this._edge("super", wantSuper),
        pUp: this._edge("up", hUp),
      };
    }
  }

  FCG.AIController = AIController;
})();
