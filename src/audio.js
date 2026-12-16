export class SoundEngine {
  constructor(initialMusicEnabled = true) {
    this.ctx = null;
    this.musicBus = null;
    this.muted = false;
    this.paused = false;
    this.musicEnabled = initialMusicEnabled;
    this.musicTimer = null;
    this.stepIdx = 0;

    // 80s NES-style 64-step upbeat river adventure loop (~143 BPM, 105ms per 16th-note step)
    // Frequencies in Hz (0 = rest)
    const C5 = 523.25, D5 = 587.33, E5 = 659.25, F5 = 698.46, G5 = 783.99, A5 = 880.0, B5 = 987.77, C6 = 1046.5;
    const G4 = 392.0, A4 = 440.0, B4 = 493.88;
    const C3 = 130.81, D3 = 146.83, E3 = 164.81, F3 = 174.61, G3 = 196.0, A3 = 220.0, B3 = 246.94;
    const C4 = 261.63, D4 = 293.66, E4 = 329.63, F4 = 349.23, G4b = 392.0;

    // Channel 1: Catchy 80s square-wave lead melody (4 bars × 16 steps)
    this.leadTrack = [
      // Bar 1 (C major - bouncy river theme)
      E5, 0, G5, 0, A5, 0, G5, E5,  C5, 0, D5, E5, G5, 0, 0, 0,
      // Bar 2 (F major -> G major hop)
      A5, 0, C6, 0, B5, A5, G5, 0,  E5, 0, D5, C5, D5, 0, 0, 0,
      // Bar 3 (C major -> A minor cheerful run)
      E5, 0, G5, 0, C6, 0, B5, A5,  G5, 0, E5, G5, A5, 0, E5, 0,
      // Bar 4 (F -> G7 -> C turnaround)
      F5, 0, A5, G5, F5, E5, D5, 0, G5, 0, B4, D5, C5, 0, 0, 0,
    ];

    // Channel 2: Driving 8-bit triangle octave bassline
    this.bassTrack = [
      // Bar 1 (C)
      C3, 0, C4, 0, G3, 0, C4, 0,   C3, 0, G3, 0, E3, 0, G3, 0,
      // Bar 2 (F -> G)
      F3, 0, C4, 0, F3, 0, A3, 0,   G3, 0, D4, 0, G3, 0, B3, 0,
      // Bar 3 (C -> Am)
      C3, 0, G3, 0, C4, 0, G3, 0,   A3, 0, E3, 0, A3, 0, C4, 0,
      // Bar 4 (F -> G -> C)
      F3, 0, C4, 0, D3, 0, A3, 0,   G3, 0, D4, 0, C3, 0, G3, 0,
    ];

    // Channel 3: Classic 80s fast sparkle arpeggio harmony
    this.arpTrack = [
      // Bar 1 (C)
      C4, E4, G4b, E4, C4, E4, G4b, E4,  C4, E4, G4b, E4, C4, E4, G4b, E4,
      // Bar 2 (F -> G)
      F4, A4, C5, A4, F4, A4, C5, A4,    G4, B4, D5, B4, G4, B4, D5, B4,
      // Bar 3 (C -> Am)
      C4, E4, G4b, E4, C4, E4, G4b, E4,  A4, C5, E5, C5, A4, C5, E5, C5,
      // Bar 4 (F -> G -> C)
      F4, A4, C5, A4, D4, F4, A4, F4,    G4, B4, D5, B4, C4, E4, G4b, 0,
    ];
  }

  _ensureMusicBus() {
    if (!this.ctx || this.musicBus) return;
    // Master music bus with gentle retro low-pass warmth & strong audible level
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3200;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.85;
    lp.connect(gain);
    gain.connect(this.ctx.destination);
    this.musicBus = lp;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    this._ensureMusicBus();
    if (this.ctx.state === 'suspended' && !this.paused) {
      this.ctx.resume();
    }
    if (this.musicEnabled && !this.musicTimer) {
      this._startMusicLoop();
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = !!enabled;
    if (this.musicEnabled) {
      if (this.ctx && !this.musicTimer && !this.paused) this._startMusicLoop();
    } else if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    return this.musicEnabled;
  }

  setPaused(isPaused) {
    this.paused = !!isPaused;
    if (!this.ctx) return;
    if (this.paused) {
      if (this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
    } else {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    }
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    if (this.musicEnabled) {
      this.unlock();
      if (!this.musicTimer) this._startMusicLoop();
    } else if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    return this.musicEnabled;
  }

  _musicNote(freq, type, duration, gainVal) {
    if (!this.ctx || !this.musicBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainVal, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.musicBus);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  _retroKick() {
    if (!this.ctx || !this.musicBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.07);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    osc.connect(g);
    g.connect(this.musicBus);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  _retroHat() {
    if (!this.ctx || !this.musicBus) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.025);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5000;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
  }

  _startMusicLoop() {
    this._ensureMusicBus();
    this.musicTimer = setInterval(() => {
      if (!this.ctx || !this.musicEnabled || this.muted || this.paused || this.ctx.state !== 'running') return;
      const i = this.stepIdx % this.leadTrack.length;
      this.stepIdx++;

      const lead = this.leadTrack[i];
      const bass = this.bassTrack[i];
      const arp = this.arpTrack[i];

      if (lead) this._musicNote(lead, 'square', 0.145, 0.11);
      if (bass) this._musicNote(bass, 'triangle', 0.16, 0.18);
      if (arp) this._musicNote(arp, 'square', 0.085, 0.036);

      // Bouncy 80s drum groove (kick on 0, 8; light snare/hat on 4, 12 and offbeats)
      const beat = i % 16;
      if (beat === 0 || beat === 8 || beat === 10) this._retroKick();
      if (beat === 4 || beat === 12 || beat === 2 || beat === 6 || beat === 14) this._retroHat();
    }, 115);
  }

  _tone(freq, type = 'square', duration = 0.12, gainVal = 0.11, delay = 0, slideTo = null) {
    if (!this.ctx || this.muted || this.paused) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playJump() {
    this._tone(240, 'triangle', 0.14, 0.13, 0, 480);
  }

  playSplash() {
    if (!this.ctx || this.muted || this.paused) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.24);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.24);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  playBubble() {
    const f = 380 + Math.random() * 180;
    this._tone(f, 'sine', 0.09, 0.07, 0, f * 1.65);
  }

  playSwim() {
    if (!this.ctx || this.muted || this.paused) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.12);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.5;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.12);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  playUndo() {
    this._tone(420, 'triangle', 0.08, 0.11, 0, 260);
    this._tone(280, 'triangle', 0.1, 0.09, 0.06, 200);
  }

  playError() {
    this._tone(160, 'square', 0.09, 0.09, 0, 120);
  }

  playBreak() {
    this._tone(180, 'square', 0.07, 0.1, 0, 95);
    this._tone(290, 'triangle', 0.06, 0.09, 0.03, 140);
  }

  playPlace() {
    this._tone(190, 'triangle', 0.08, 0.13, 0, 270);
  }

  playPickup() {
    this._tone(587.33, 'triangle', 0.09, 0.12, 0);
    this._tone(880.0, 'triangle', 0.14, 0.12, 0.06);
  }

  playClamCrack(isGolden = false) {
    this._tone(320, 'square', 0.05, 0.1, 0, 210);
    this._tone(360, 'square', 0.05, 0.1, 0.11, 230);
    if (isGolden) {
      this._tone(523.25, 'triangle', 0.14, 0.14, 0.22);
      this._tone(659.25, 'triangle', 0.14, 0.14, 0.30);
      this._tone(783.99, 'triangle', 0.16, 0.15, 0.38);
      this._tone(1046.5, 'triangle', 0.28, 0.16, 0.46);
    } else {
      this._tone(659.25, 'triangle', 0.12, 0.13, 0.22);
      this._tone(987.77, 'triangle', 0.18, 0.13, 0.31);
    }
  }

  playCraft() {
    this._tone(440, 'triangle', 0.09, 0.12, 0);
    this._tone(554.37, 'triangle', 0.09, 0.12, 0.07);
    this._tone(659.25, 'triangle', 0.16, 0.13, 0.14);
  }

  playQuestDone() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._tone(n, 'triangle', 0.18, 0.15, i * 0.09);
    });
  }
}
