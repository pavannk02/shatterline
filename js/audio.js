/* SHATTERLINE — Procedural Web Audio Synthesizer */
(function (global) {
  'use strict';

  // Lush major pentatonic frequencies (C5 -> E7)
  const PENTATONIC = [
    523.25, 587.33, 659.25, 783.99, 880.0,
    1046.5, 1174.66, 1318.51, 1567.98, 1760.0,
    2093.0, 2349.32, 2637.02,
  ];

  // Dark synthwave bass root progression (Hz)
  const BASS_ROOTS = [65.41, 65.41, 77.78, 58.27]; // C2, C2, Eb2, Bb1
  // Crisp minor/pentatonic arpeggio notes for Overdrive (x25+)
  const ARP_PATTERN = [261.63, 311.13, 392.0, 523.25, 392.0, 311.13, 466.16, 392.0];

  class SoundEngine {
    constructor(muted) {
      this.ctx = null;
      this.master = null;
      this.filter = null;
      this.compressor = null;
      this.noiseBuffer = null;
      this.muted = Boolean(muted);
      this.adSuspended = false;
      this.unlocked = false;
      this.beatAccum = 0;
      this.beatStep = 0;
      this.slowMoAmount = 0;
    }

    unlock() {
      if (this.unlocked) {
        if (this.ctx && this.ctx.state === 'suspended' && !this.adSuspended) {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        this.ctx = new AudioCtx();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 6;
        this.compressor.attack.value = 0.005;
        this.compressor.release.value = 0.14;

        this.filter = this.ctx.createBiquadFilter();
        this.filter.type = 'lowpass';
        this.filter.frequency.value = 19000;
        this.filter.Q.value = 1.2;

        this.master = this.ctx.createGain();
        this.master.gain.value = (this.muted || this.adSuspended) ? 0 : 0.62;

        this.filter.connect(this.compressor);
        this.compressor.connect(this.master);
        this.master.connect(this.ctx.destination);

        // Pre-bake 1s white noise buffer for whooshes, shatters & hi-hats
        const len = Math.floor(this.ctx.sampleRate * 1.0);
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }

        if (this.ctx.state === 'suspended' && !this.adSuspended) {
          this.ctx.resume().catch(() => {});
        }
        this.unlocked = true;
      } catch (_) {
        // Ignore audio init restrictions safely
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      this._syncMasterGain();
    }

    setAdSuspended(suspended) {
      this.adSuspended = Boolean(suspended);
      this._syncMasterGain();
      if (!this.ctx) return;
      if (this.adSuspended && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      } else if (!this.adSuspended && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    _syncMasterGain() {
      if (this.master && this.ctx) {
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setTargetAtTime((this.muted || this.adSuspended) ? 0 : 0.62, now, 0.03);
      }
    }

    setSlowMo(amount) {
      this.slowMoAmount = Math.max(0, Math.min(1, amount));
      if (!this.filter || !this.ctx) return;
      const targetFreq = 19000 * Math.pow(0.032, this.slowMoAmount); // 19kHz -> ~608Hz
      this.filter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.055);
      this.filter.Q.setTargetAtTime(1.1 + this.slowMoAmount * 2.4, this.ctx.currentTime, 0.055);
    }

    _ready() {
      return this.unlocked && this.ctx && !this.muted && !this.adSuspended && this.ctx.state === 'running';
    }

    // Reactive subtle 124 BPM fever/overdrive pulse driven by game loop
    tickPulse(dt, combo, active) {
      if (!this._ready() || !active || combo < 3) {
        this.beatAccum = 0;
        return;
      }
      const bpm = combo >= 45 ? 136 : combo >= 25 ? 130 : 124;
      const stepDuration = 60 / bpm / 2; // eighth-note pulse
      this.beatAccum += dt;
      if (this.beatAccum < stepDuration) return;
      this.beatAccum -= stepDuration;

      const step = this.beatStep % 16;
      const bar = Math.floor(this.beatStep / 16) % BASS_ROOTS.length;
      const now = this.ctx.currentTime;
      const duck = 1 - this.slowMoAmount * 0.65;

      // Subtle kick pulse on quarter beats once combo >= 6
      if (combo >= 6 && step % 2 === 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(combo >= 25 ? 128 : 118, now);
        osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);
        g.gain.setValueAtTime((combo >= 25 ? 0.115 : 0.095) * duck, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        osc.connect(g);
        g.connect(this.filter);
        osc.start(now);
        osc.stop(now + 0.14);
      }

      // Driving offbeat synth bass pulse when in Fever (combo >= 10)
      if (combo >= 10 && step % 2 === 1) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(BASS_ROOTS[bar], now);
        g.gain.setValueAtTime((combo >= 25 ? 0.042 : 0.032) * duck, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 340 + Math.min(combo, 45) * 16;
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.filter);
        osc.start(now);
        osc.stop(now + 0.17);
      }

      // Crystalline overdrive arpeggio at combo >= 25
      if (combo >= 25) {
        const noteIdx = step % ARP_PATTERN.length;
        const mult = combo >= 45 ? 2 : 1;
        const freq = ARP_PATTERN[noteIdx] * (BASS_ROOTS[bar] / 65.41) * mult;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.036 * duck, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(g);
        g.connect(this.filter);
        osc.start(now);
        osc.stop(now + 0.15);
      }

      // Crisp hi-hat tick
      if (combo >= 4 && (step % 2 === 1 || combo >= 14)) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 7200;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime((step % 2 === 1 ? 0.028 : 0.015) * duck, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        src.connect(hp);
        hp.connect(g);
        g.connect(this.filter);
        src.start(now, Math.random() * 0.5, 0.045);
      }

      this.beatStep += 1;
    }

    playDash(bounces = 0) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;

      // Filtered noise whoosh
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1900, now);
      bp.frequency.exponentialRampToValueAtTime(340, now + 0.19);
      bp.Q.value = 2.0;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.21);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.filter);
      src.start(now, 0, 0.22);

      // Blade sweep tone
      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(560 + bounces * 90, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.15);
      og.gain.setValueAtTime(0.16, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(og);
      og.connect(this.filter);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    playSlice(combo = 1, isMultikill = false) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const idx = Math.min(PENTATONIC.length - 1, Math.max(0, combo - 1));
      const freq = PENTATONIC[idx];

      // Crystalline pentatonic pluck
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.015, now + 0.04);
      osc2.frequency.setValueAtTime(freq * 2, now);

      g.gain.setValueAtTime(0.2, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (isMultikill ? 0.34 : 0.22));

      osc.connect(g);
      osc2.connect(g);
      g.connect(this.filter);
      osc.start(now);
      osc2.start(now);
      osc.stop(now + 0.36);
      osc2.stop(now + 0.36);

      // Subtle glass shatter transient
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2800;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.14, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      src.connect(hp);
      hp.connect(ng);
      ng.connect(this.filter);
      src.start(now, Math.random() * 0.4, 0.08);
    }

    playMultikillChord(count) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const baseIdx = Math.min(PENTATONIC.length - 4, Math.max(0, count - 1));
      const notes = [PENTATONIC[baseIdx], PENTATONIC[baseIdx + 2], PENTATONIC[baseIdx + 3]];

      notes.forEach((f, i) => {
        const t = now + i * 0.032;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.14, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
        osc.connect(g);
        g.connect(this.filter);
        osc.start(t);
        osc.stop(t + 0.44);
      });
    }

    playBank(bounceIndex = 1) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const pitchMult = 1 + Math.min(3, Math.max(0, bounceIndex - 1)) * 0.24;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1420 * pitchMult, now);
      osc.frequency.exponentialRampToValueAtTime(980 * pitchMult, now + 0.14);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g);
      g.connect(this.filter);
      osc.start(now);
      osc.stop(now + 0.18);
    }

    playParry() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      [880, 1318.5, 1760].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.06, now + 0.08);
        g.gain.setValueAtTime(0.12 - i * 0.025, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.connect(g);
        g.connect(this.filter);
        osc.start(now);
        osc.stop(now + 0.36);
      });
    }

    playShieldClank() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(85, now + 0.11);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 900;
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.filter);
      osc.start(now);
      osc.stop(now + 0.13);
    }

    playTelegraph() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.16);
      g.gain.setValueAtTime(0.045, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.connect(g);
      g.connect(this.filter);
      osc.start(now);
      osc.stop(now + 0.18);
    }

    playNova() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;

      // Sub-bass cinematic drop
      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(175, now);
      sub.frequency.exponentialRampToValueAtTime(28, now + 0.65);
      sg.gain.setValueAtTime(0.42, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      sub.connect(sg);
      sg.connect(this.compressor);
      sub.start(now);
      sub.stop(now + 0.74);

      // Shockwave noise sweep
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(6400, now);
      lp.frequency.exponentialRampToValueAtTime(260, now + 0.58);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.28, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
      src.connect(lp);
      lp.connect(ng);
      ng.connect(this.compressor);
      src.start(now, 0, 0.64);

      // Shimmer chord
      [523.25, 783.99, 1046.5, 1567.98].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + i * 0.025);
        g.gain.setValueAtTime(0.09, now + i * 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(now + i * 0.025);
        osc.stop(now + 0.68);
      });
    }

    playPickup(combo = 1) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const f = PENTATONIC[Math.min(PENTATONIC.length - 1, 2 + (combo % 7))];
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 1.25, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.5, now + 0.055);
      g.gain.setValueAtTime(0.055, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(g);
      g.connect(this.filter);
      osc.start(now);
      osc.stop(now + 0.08);
    }

    playDamage() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.28);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.32);

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 620;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.26, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.compressor);
      src.start(now, 0, 0.25);
    }

    playUpgrade() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const t = now + i * 0.055;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.13, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(t);
        osc.stop(t + 0.38);
      });
    }

    playNewBest() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      [659.25, 880, 1046.5, 1318.5, 1567.98].forEach((f, i) => {
        const t = now + i * 0.065;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.12, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(t);
        osc.stop(t + 0.48);
      });
    }

    playGameOver() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      [392.0, 311.13, 261.63, 196.0].forEach((f, i) => {
        const t = now + i * 0.11;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.92, t + 0.32);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 1100;
        g.gain.setValueAtTime(0.11, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.compressor);
        osc.start(t);
        osc.stop(t + 0.4);
      });
    }

    playGraze() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2200, now);
      osc.frequency.exponentialRampToValueAtTime(3200, now + 0.05);
      g.gain.setValueAtTime(0.075, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(g);
      g.connect(this.filter);
      osc.start(now);
      osc.stop(now + 0.07);
    }

    playVolatileBlast() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;

      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(145, now);
      sub.frequency.exponentialRampToValueAtTime(32, now + 0.36);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(620, now);
      lp.frequency.exponentialRampToValueAtTime(120, now + 0.36);
      sg.gain.setValueAtTime(0.28, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      sub.connect(lp);
      lp.connect(sg);
      sg.connect(this.compressor);
      sub.start(now);
      sub.stop(now + 0.4);

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1100, now);
      bp.frequency.exponentialRampToValueAtTime(240, now + 0.3);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.24, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.compressor);
      src.start(now, 0, 0.33);
    }

    playPrismShatter() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      [1046.5, 1318.51, 1567.98, 2093.0, 2637.02].forEach((f, i) => {
        const t = now + i * 0.028;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = i % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.11, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(t);
        osc.stop(t + 0.44);
      });
    }

    playMissionComplete() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      [659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
        const t = now + i * 0.055;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.11, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(t);
        osc.stop(t + 0.34);
      });
    }

    playCountdownTick(urgent = false) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(urgent ? 980 : 660, now);
      g.gain.setValueAtTime(urgent ? 0.09 : 0.055, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.065);
    }

    playRevive() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      [261.63, 392.0, 523.25, 659.25, 1046.5].forEach((f, i) => {
        const t = now + i * 0.06;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 1.12, t + 0.25);
        g.gain.setValueAtTime(0.14, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(t);
        osc.stop(t + 0.4);
      });
    }

    playBumper(bounceIndex = 1) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const mult = 1 + Math.min(4, Math.max(0, bounceIndex - 1)) * 0.18;
      // Glassy pinball bumper ping (fundamental + harmonic overtone)
      [1174.66 * mult, 2349.32 * mult].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.04, now + 0.04);
        g.gain.setValueAtTime(i === 0 ? 0.16 : 0.08, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + (i === 0 ? 0.26 : 0.16));
        osc.connect(g);
        g.connect(this.filter);
        osc.start(now);
        osc.stop(now + 0.28);
      });
    }

    playSynergy() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      [392.0, 587.33, 783.99, 1174.66, 1567.98].forEach((f, i) => {
        const t = now + i * 0.055;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = i < 2 ? 'sawtooth' : 'triangle';
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 2600;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.11, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.compressor);
        osc.start(t);
        osc.stop(t + 0.68);
      });
    }
  }

  global.SLSound = SoundEngine;
})(window);
