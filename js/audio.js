/* ===========================================================
   audio.js — Web Audio synthesized SFX + light background music.
   No external assets; everything is generated procedurally.
   =========================================================== */
(function () {
  "use strict";
  const FCG = (window.FCG = window.FCG || {});

  class AudioManager {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.enabled = true;
      this.musicOn = true;
      this._musicTimer = null;
      this._step = 0;
    }

    // Must be called after a user gesture (browsers block autoplay).
    init() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { this.enabled = false; return; }
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.master);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.22;
      this.musicGain.connect(this.master);
    }

    resume() {
      if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
    }

    _env(dur, peak, attack = 0.005) {
      const t = this.ctx.currentTime;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      return g;
    }

    _tone(freq, dur, type, peak, dest) {
      if (!this.enabled || !this.ctx) return;
      const o = this.ctx.createOscillator();
      o.type = type || "sine";
      o.frequency.value = freq;
      const g = this._env(dur, peak);
      o.connect(g);
      g.connect(dest || this.sfxGain);
      o.start();
      o.stop(this.ctx.currentTime + dur + 0.02);
    }

    _noise(dur, peak, filterFreq, dest) {
      if (!this.enabled || !this.ctx) return;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = filterFreq || 1200;
      const g = this._env(dur, peak);
      src.connect(f);
      f.connect(g);
      g.connect(dest || this.sfxGain);
      src.start();
      src.stop(this.ctx.currentTime + dur + 0.02);
    }

    // ---------- Named SFX ----------
    sfx(name) {
      if (!this.enabled || !this.ctx) return;
      this.resume();
      switch (name) {
        case "punch":   this._noise(0.09, 0.5, 900); this._tone(180, 0.08, "square", 0.18); break;
        case "kick":    this._noise(0.14, 0.7, 600); this._tone(110, 0.13, "sawtooth", 0.22); break;
        case "hit":     this._noise(0.12, 0.6, 1500); this._tone(140, 0.1, "square", 0.25); break;
        case "block":   this._noise(0.08, 0.4, 2500); this._tone(420, 0.06, "square", 0.15); break;
        case "kickball":this._tone(320, 0.05, "triangle", 0.35); this._noise(0.05, 0.4, 1800); break;
        case "header":  this._tone(240, 0.07, "sine", 0.3); this._noise(0.06, 0.35, 1400); break;
        case "bounce":  this._tone(520, 0.05, "sine", 0.18); break;
        case "whoosh":  this._noise(0.16, 0.25, 700); break;
        case "jump":    this._tone(300, 0.12, "sine", 0.2); break;
        case "ko":      this._tone(90, 0.6, "sawtooth", 0.4); this._noise(0.5, 0.5, 500); break;
        case "super":   this._chord([196, 247, 294, 392], 0.5, "sawtooth", 0.18); break;
        case "meter":   this._tone(660, 0.08, "square", 0.12); this._tone(880, 0.12, "square", 0.1); break;
        case "whistle": this._tone(2200, 0.12, "sine", 0.18); this._tone(2600, 0.18, "sine", 0.14); break;
        case "cheer":   this._noise(0.7, 0.3, 3000); break;
        case "select":  this._tone(740, 0.07, "square", 0.18); break;
        case "confirm": this._tone(523, 0.08, "square", 0.18); this._tone(784, 0.14, "square", 0.16); break;
        case "round":   this._chord([330, 415, 494], 0.4, "triangle", 0.2); break;
        case "fight":   this._tone(196, 0.3, "sawtooth", 0.3); this._tone(392, 0.3, "square", 0.18); break;
        default: break;
      }
    }

    _chord(freqs, dur, type, peak) {
      freqs.forEach((f, i) =>
        setTimeout(() => this._tone(f, dur, type, peak), i * 18)
      );
    }

    announcer(/* word */) {
      // Stylized "voice" — a short formant-ish blip; full TTS avoided for size.
      this._tone(220, 0.18, "sawtooth", 0.14);
    }

    // ---------- Background music (simple arpeggio loop) ----------
    startMusic(tempo = 150) {
      if (!this.enabled || !this.ctx || !this.musicOn) return;
      this.stopMusic();
      const scale = [0, 3, 5, 7, 10, 12, 10, 7]; // minor pentatonic vibe
      const root = 110;
      const beat = 60 / tempo / 2;
      this._step = 0;
      this._musicTimer = setInterval(() => {
        if (!this.musicOn) return;
        const n = scale[this._step % scale.length];
        const f = root * Math.pow(2, n / 12);
        this._tone(f, beat * 1.4, "triangle", 0.10, this.musicGain);
        if (this._step % 4 === 0)
          this._tone(f / 2, beat * 2, "sine", 0.12, this.musicGain);
        if (this._step % 2 === 0) this._noise(0.04, 0.06, 4000, this.musicGain);
        this._step++;
      }, beat * 1000);
    }

    stopMusic() {
      if (this._musicTimer) { clearInterval(this._musicTimer); this._musicTimer = null; }
    }

    toggleMusic() {
      this.musicOn = !this.musicOn;
      if (!this.musicOn) this.stopMusic();
      else this.startMusic();
      return this.musicOn;
    }

    toggleSound() {
      this.enabled = !this.enabled;
      if (!this.enabled) this.stopMusic();
      return this.enabled;
    }
  }

  FCG.Audio = new AudioManager();
})();
