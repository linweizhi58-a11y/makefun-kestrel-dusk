/**
 * KESTREL DUSK — Procedural WebAudio Synthesizer
 * Generates 100% external-asset-free aviation soundscape: jet turbine whine,
 * afterburner roar, wind rush, stall warning horn, radar lock tones, ring chimes & crash boom.
 */
(function (global) {
  'use strict';

  const KD = (global.KestrelDusk = global.KestrelDusk || {});

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.ready = false;
      this.muted = false;
      this.stallBeepTimer = 0;
      this.lockBeepTimer = 0;
    }

    unlock() {
      if (this.ready) {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.28;
        this.masterGain.connect(this.ctx.destination);

        // Create reusable 2-second white noise buffer for jet exhaust & wind rush
        const bufLen = this.ctx.sampleRate * 2;
        const noiseBuf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < bufLen; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuf = noiseBuf;

        // 1. Jet exhaust filtered noise
        const jetNoise = this.ctx.createBufferSource();
        jetNoise.buffer = noiseBuf;
        jetNoise.loop = true;
        this.jetFilter = this.ctx.createBiquadFilter();
        this.jetFilter.type = 'lowpass';
        this.jetFilter.frequency.value = 260;
        this.jetGain = this.ctx.createGain();
        this.jetGain.gain.value = 0.0;
        jetNoise.connect(this.jetFilter);
        this.jetFilter.connect(this.jetGain);
        this.jetGain.connect(this.masterGain);
        jetNoise.start();

        // 2. Turbine compressor whine oscillator
        this.turbineOsc = this.ctx.createOscillator();
        this.turbineOsc.type = 'sawtooth';
        this.turbineOsc.frequency.value = 180;
        const turbFilter = this.ctx.createBiquadFilter();
        turbFilter.type = 'bandpass';
        turbFilter.frequency.value = 420;
        turbFilter.Q.value = 2.4;
        this.turbineGain = this.ctx.createGain();
        this.turbineGain.gain.value = 0.0;
        this.turbineOsc.connect(turbFilter);
        turbFilter.connect(this.turbineGain);
        this.turbineGain.connect(this.masterGain);
        this.turbineOsc.start();

        // 3. Aerodynamic wind rush
        const windNoise = this.ctx.createBufferSource();
        windNoise.buffer = noiseBuf;
        windNoise.loop = true;
        this.windFilter = this.ctx.createBiquadFilter();
        this.windFilter.type = 'bandpass';
        this.windFilter.frequency.value = 520;
        this.windFilter.Q.value = 1.2;
        this.windGain = this.ctx.createGain();
        this.windGain.gain.value = 0.0;
        windNoise.connect(this.windFilter);
        this.windFilter.connect(this.windGain);
        this.windGain.connect(this.masterGain);
        windNoise.start();

        this.ready = true;
      } catch (_) {
        this.ready = false;
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.28, this.ctx.currentTime, 0.04);
      }
      return this.muted;
    }

    update(dt, state, missionState, isPlaying) {
      if (!this.ready || !this.ctx) return;
      const now = this.ctx.currentTime;

      if (!isPlaying || state.crashed) {
        this.jetGain.gain.setTargetAtTime(0, now, 0.12);
        this.turbineGain.gain.setTargetAtTime(0, now, 0.12);
        this.windGain.gain.setTargetAtTime(0, now, 0.12);
        return;
      }

      const thr = state.fuel > 0 ? state.throttle : 0;
      const abBoost = thr > 0.8 ? (thr - 0.8) * 5.0 : 0;
      const spdRatio = KD.clamp(state.airspeedKts / 450, 0, 1);

      this.jetFilter.frequency.setTargetAtTime(220 + thr * 680 + abBoost * 540, now, 0.06);
      this.jetGain.gain.setTargetAtTime(0.08 + thr * 0.26 + abBoost * 0.22, now, 0.06);

      this.turbineOsc.frequency.setTargetAtTime(140 + thr * 310 + spdRatio * 60, now, 0.06);
      this.turbineGain.gain.setTargetAtTime(0.02 + thr * 0.055, now, 0.06);

      this.windFilter.frequency.setTargetAtTime(340 + spdRatio * 960, now, 0.08);
      this.windGain.gain.setTargetAtTime(0.02 + spdRatio * 0.16 + state.buffetAmount * 0.12, now, 0.08);

      // Intermittent aviation stall warning horn
      if (state.isStalling) {
        this.stallBeepTimer -= dt;
        if (this.stallBeepTimer <= 0) {
          this.stallBeepTimer = 0.26;
          this._playTone(880, 0.12, 'square', 0.14);
        }
      } else {
        this.stallBeepTimer = 0;
      }

      // Radar lock acquisition chirp
      if (missionState && missionState.lockProgress > 0.12) {
        this.lockBeepTimer -= dt;
        if (this.lockBeepTimer <= 0) {
          const locked = missionState.lockProgress >= 0.95;
          this.lockBeepTimer = locked ? 0.16 : 0.34 - missionState.lockProgress * 0.18;
          this._playTone(locked ? 1320 : 940, locked ? 0.11 : 0.06, 'sine', locked ? 0.13 : 0.08);
        }
      }
    }

    _playTone(freq, dur, type, gainVal) {
      if (!this.ready || !this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(gainVal, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    playRingChime() {
      this._playTone(660, 0.14, 'triangle', 0.22);
      setTimeout(() => this._playTone(990, 0.22, 'triangle', 0.2), 75);
    }

    playInterceptPulse() {
      this._playTone(1480, 0.08, 'sawtooth', 0.18);
      setTimeout(() => this._playTone(440, 0.24, 'triangle', 0.22), 65);
    }

    playToggleClick(high) {
      this._playTone(high ? 520 : 340, 0.07, 'square', 0.12);
    }

    playBingoWarning() {
      this._playTone(740, 0.15, 'sawtooth', 0.16);
      setTimeout(() => this._playTone(580, 0.18, 'sawtooth', 0.16), 170);
    }

    playTouchdown() {
      this._playTone(190, 0.16, 'sawtooth', 0.18);
    }

    playDamageScrape() {
      this._playTone(120, 0.28, 'sawtooth', 0.28);
    }

    playCrashBoom() {
      if (!this.ready || !this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(340, now);
      filt.frequency.exponentialRampToValueAtTime(45, now + 1.1);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.65, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
      src.connect(filt);
      filt.connect(g);
      g.connect(this.masterGain);
      src.start(now);
      src.stop(now + 1.3);
    }
  }

  KD.SoundEngine = SoundEngine;
})(window);
