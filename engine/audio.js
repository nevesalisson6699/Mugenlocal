/**
 * MUGEN: BATTLEWORLD — Motor de Áudio v0.2 (100% Web Audio SFX em camadas + Música Dinâmica)
 *
 * - ZERO dublagem robótica / ZERO requisições para `assets/audio/announcer/`.
 * - Suporte opcional a trilhas externas (`EXTERNAL_MUSIC_CONFIG.enabled = true`).
 *   Quando `enabled = false` (padrão), não faz nenhuma requisição HTTP e toca a trilha
 *   procedural multi-camada sem risco de 404.
 */

const SETTINGS_KEY = 'mugen_battleworld_settings';

export const EXTERNAL_MUSIC_CONFIG = {
  enabled: false,
  menu: './assets/audio/music/menu.mp3',
  battle: './assets/audio/music/battle.mp3',
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.noiseBuffer = null;

    this.settings = {
      master: 0.75,
      sfx: 0.85,
      music: 0.45,
      muted: false,
    };
    this._loadSettings();

    this.currentTrack = 'none';
    this.battleIntense = false;
    this.cutsceneAct = 1;
    this.cutsceneNodes = new Set();
    this.musicTimer = null;
    this.musicStep = 0;
    this.externalAudio = null;
    this.externalFailed = new Set();
  }

  setMuted(muted) {
    this.settings.muted = Boolean(muted);
    this._applyVolumes();
    this.saveSettings();
  }

  toggleMute() {
    this.setMuted(!this.settings.muted);
    return this.settings.muted;
  }

  _loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.master === 'number') this.settings.master = parsed.master;
        if (typeof parsed.sfx === 'number') this.settings.sfx = parsed.sfx;
        if (typeof parsed.music === 'number') this.settings.music = parsed.music;
        if (typeof parsed.muted === 'boolean') this.settings.muted = parsed.muted;
      }
    } catch {
      // Ignore storage errors
    }
  }

  saveSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      const prev = raw ? JSON.parse(raw) : {};
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...prev, ...this.settings }));
    } catch {
      // Ignore storage errors
    }
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();

      // Gentle master limiter/compressor for punchy arcade mix without clipping
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.ratio.value = 6;
      comp.attack.value = 0.004;
      comp.release.value = 0.14;

      this.sfxGain.connect(comp);
      this.musicGain.connect(comp);
      comp.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Shared reusable white noise buffer
      const sr = this.ctx.sampleRate;
      const len = sr * 1.5;
      this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      this._applyVolumes();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.currentTrack !== 'none' && !this.musicTimer && !this.externalAudio) {
      this._startMusic();
    }
  }

  _applyVolumes() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.settings.muted ? 0 : this.settings.master, now, 0.02);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfx, now, 0.02);
    this.musicGain.gain.setTargetAtTime(this.settings.music * 0.48, now, 0.04);
    if (this.externalAudio) {
      this.externalAudio.volume = this.settings.muted
        ? 0
        : Math.max(0, Math.min(1, this.settings.master * this.settings.music));
    }
  }

  setVolume(channel, value) {
    const clamped = Math.max(0, Math.min(1, Number(value) || 0));
    if (channel in this.settings) {
      this.settings[channel] = clamped;
      this._applyVolumes();
      this.saveSettings();
    }
  }

  setMusicTrack(track) {
    if (this.currentTrack === track) return;
    if (this.currentTrack === 'cutscene' && track !== 'cutscene') {
      this.stopCutsceneAudio();
    }
    this.currentTrack = track;
    this.musicStep = 0;
    if (track === 'cutscene') this.cutsceneAct = 1;
    this._stopMusic();
    if (track !== 'none' && this.ctx && this.ctx.state === 'running') {
      this._startMusic();
    }
  }

  setCutsceneAct(act) {
    const next = Math.max(1, Math.min(5, Math.floor(Number(act) || 1)));
    if (this.cutsceneAct === next) return;
    this.cutsceneAct = next;
    if (this.currentTrack === 'cutscene' && this.musicTimer) {
      this._startProceduralScheduler();
    }
  }

  _registerCutsceneNode(node) {
    if (!node) return;
    this.cutsceneNodes.add(node);
    const prev = node.onended;
    node.onended = () => {
      this.cutsceneNodes.delete(node);
      if (typeof prev === 'function') prev();
    };
  }

  stopCutsceneAudio() {
    for (const node of Array.from(this.cutsceneNodes)) {
      try {
        node.stop(0);
      } catch {
        // already stopped
      }
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    }
    this.cutsceneNodes.clear();
    if (this.currentTrack === 'cutscene') {
      this._stopMusic();
    }
  }

  getDebugAudioState() {
    return {
      unlocked: Boolean(this.ctx && this.ctx.state === 'running'),
      state: this.ctx ? this.ctx.state : 'uninitialized',
      track: this.currentTrack,
      cutsceneAct: this.cutsceneAct,
      activeCutsceneNodes: this.cutsceneNodes.size,
    };
  }

  setBattleIntensity(intense) {
    const flag = Boolean(intense);
    if (this.battleIntense === flag) return;
    this.battleIntense = flag;
    if (this.currentTrack === 'battle' && this.musicTimer) {
      this._startProceduralScheduler();
    }
  }

  _stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.externalAudio) {
      try {
        this.externalAudio.pause();
        this.externalAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.externalAudio = null;
    }
  }

  _startMusic() {
    this._stopMusic();
    if (this.currentTrack === 'none') return;

    // Optional external music files (disabled by default to guarantee 0 HTTP 404s)
    if (EXTERNAL_MUSIC_CONFIG.enabled && !this.externalFailed.has(this.currentTrack)) {
      const url = EXTERNAL_MUSIC_CONFIG[this.currentTrack];
      if (url) {
        const audio = new Audio(url);
        audio.loop = true;
        audio.volume = Math.max(0, Math.min(1, this.settings.master * this.settings.music));
        audio.onerror = () => {
          this.externalFailed.add(this.currentTrack);
          this.externalAudio = null;
          this._startProceduralScheduler();
        };
        this.externalAudio = audio;
        audio.play().catch(() => {
          this.externalAudio = null;
          this._startProceduralScheduler();
        });
        return;
      }
    }

    this._startProceduralScheduler();
  }

  _startProceduralScheduler() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (!this.ctx || this.currentTrack === 'none') return;

    // Dynamic tempo per track & cutscene act
    let stepMs = 260;
    if (this.currentTrack === 'battle') {
      stepMs = this.battleIntense ? 91 : 103;
    } else if (this.currentTrack === 'cutscene') {
      const actTempos = { 1: 280, 2: 240, 3: 175, 4: 135, 5: 290 };
      stepMs = actTempos[this.cutsceneAct] || 220;
    }

    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      if (this.currentTrack === 'menu') {
        this._playMenuStep(this.musicStep++);
      } else if (this.currentTrack === 'battle') {
        this._playBattleStep(this.musicStep++);
      } else if (this.currentTrack === 'cutscene') {
        this._playCutsceneStep(this.musicStep++);
      }
    }, stepMs);
  }

  _tone(freq, dur, type = 'sawtooth', gain = 0.14, dest = this.musicGain, slideTo = null, filterFreq = null, delay = 0, trackCutscene = false) {
    if (!this.ctx || !dest) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);

    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.014, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    if (filterFreq) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(filterFreq, t0);
      osc.connect(f);
      f.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(dest);
    if (trackCutscene) this._registerCutsceneNode(osc);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  _noise(dur, filterFreq = 1200, filterType = 'lowpass', gain = 0.18, dest = this.sfxGain, delay = 0, q = 1, trackCutscene = false) {
    if (!this.ctx || !dest || !this.noiseBuffer) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, t0);
    filter.Q.value = q;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.01, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    if (trackCutscene) this._registerCutsceneNode(src);
    src.start(t0, Math.random() * 0.4, dur + 0.04);
  }

  // Dedicated 5-Act Cinematic Cutscene Soundtrack (D minor / Phrygian 16-bit dark epic)
  _playCutsceneStep(step) {
    const act = this.cutsceneAct;
    const i = step % 16;

    if (act === 1) {
      // Deep cosmic sub-drone + eerie dimensional swell
      if (i % 8 === 0) {
        const root = i === 0 ? 55.0 : 51.91; // A1 -> Ab1 ominous drift
        this._tone(root, 2.3, 'sawtooth', 0.075, this.musicGain, root * 0.96, 300, 0, true);
        this._tone(root * 0.5, 2.4, 'sine', 0.16, this.musicGain, null, null, 0, true);
        this._noise(1.8, 320, 'bandpass', 0.055, this.musicGain, 0, 1.4, true);
      }
      if (i % 4 === 2) {
        const high = [220, 233.08, 261.63, 220][Math.floor(i / 4) % 4];
        this._tone(high, 0.7, 'triangle', 0.042, this.musicGain, high * 1.03, 900, 0, true);
      }
    } else if (act === 2) {
      // Ominous Doom synth-organ progression (D minor / Phrygian)
      const chords = [
        [73.42, 110.0, 146.83],  // Dm
        [69.30, 103.83, 138.59], // Db (tension)
        [58.27, 87.31, 116.54],  // Bb
        [65.41, 98.0, 130.81],   // C
      ];
      if (i % 4 === 0) {
        const ch = chords[Math.floor(i / 4) % chords.length];
        ch.forEach((f, idx) => {
          this._tone(f, 1.15, idx === 0 ? 'sawtooth' : 'triangle', idx === 0 ? 0.08 : 0.055, this.musicGain, null, 620, 0, true);
        });
        this._tone(ch[0] * 0.5, 0.65, 'sine', 0.15, this.musicGain, null, null, 0, true);
      }
    } else if (act === 3) {
      // Forge tension: pulsing arcane bass + rising arpeggio
      const bass = [73.42, 73.42, 87.31, 98.0][Math.floor(i / 4) % 4];
      if (i % 2 === 0) {
        this._tone(bass, 0.24, 'sawtooth', 0.1, this.musicGain, null, 760, 0, true);
      }
      const arp = [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 587.33, 440.0];
      this._tone(arp[i % arp.length], 0.16, 'triangle', 0.06, this.musicGain, null, 1500, 0, true);
      if (i % 4 === 0) {
        this._tone(120, 0.14, 'sine', 0.18, this.musicGain, 42, null, 0, true);
      }
    } else if (act === 4) {
      // Accelerated heroic summoning arpeggio + rhythmic low percussion
      if (i % 4 === 0) {
        this._tone(135, 0.13, 'sine', 0.22, this.musicGain, 42, null, 0, true);
      }
      if (i % 4 === 2) {
        this._noise(0.08, 2200, 'highpass', 0.075, this.musicGain, 0, 1, true);
      }
      const bass4 = [73.42, 87.31, 98.0, 110.0][Math.floor(i / 4) % 4];
      this._tone(bass4, 0.12, 'sawtooth', 0.095, this.musicGain, null, 880, 0, true);
      const arp4 = [293.66, 349.23, 440.0, 587.33, 523.25, 440.0, 392.0, 349.23];
      this._tone(arp4[i % arp4.length], 0.11, 'square', 0.042, this.musicGain, null, 1900, 0, true);
    } else {
      // Act 5: Epic resolved pad slowly decaying toward Menu
      if (i % 8 === 0) {
        this._tone(73.42, 2.2, 'sawtooth', 0.065, this.musicGain, null, 520, 0, true);
        this._tone(110.0, 2.2, 'triangle', 0.055, this.musicGain, null, 720, 0, true);
        this._tone(146.83, 2.0, 'triangle', 0.05, this.musicGain, null, 980, 0, true);
      }
    }
  }

  // Dark Epic Battleworld Menu / Cutscene Synth Theme (D minor / Phrygian)
  _playMenuStep(step) {
    const i = step % 32;
    const padRoots = [73.42, 65.41, 58.27, 61.74]; // D2, C2, Bb1, B1
    if (i % 8 === 0) {
      const r = padRoots[Math.floor(i / 8) % padRoots.length];
      // Orchestral minor pad chord (root + minor 3rd + 5th)
      this._tone(r, 2.2, 'sawtooth', 0.065, this.musicGain, null, 520);
      this._tone(r * 1.189, 2.2, 'sawtooth', 0.045, this.musicGain, null, 460);
      this._tone(r * 1.498, 2.2, 'triangle', 0.055, this.musicGain, null, 680);
      // Pulsing sub hit
      this._tone(r * 0.5, 0.9, 'sine', 0.14, this.musicGain, r * 0.42);
    }

    // Tense arpeggio
    const arp = [293.66, 349.23, 440, 311.13, 293.66, 261.63, 220, 293.66];
    if (i % 2 === 0) {
      this._tone(arp[(i / 2) % arp.length], 0.34, 'triangle', 0.055, this.musicGain, null, 1100);
    }

    // Subtle distant thunder swell once per phrase
    if (i === 24) {
      this._noise(1.1, 240, 'lowpass', 0.075, this.musicGain);
    }
  }

  // Dynamic 64-step Arcade Fighting Battle Theme
  _playBattleStep(step) {
    const i = step % 64;
    const intense = this.battleIntense;

    // Drum kit: punchy kick, crisp layered snare, crisp hi-hat (double-time when intense)
    if (i % 8 === 0 || i % 8 === 6 || (intense && i % 16 === 14)) {
      this._tone(145, 0.12, 'sine', 0.25, this.musicGain, 42);
      this._noise(0.03, 950, 'bandpass', 0.06, this.musicGain);
    }
    if (i % 8 === 4) {
      this._noise(0.11, 2400, 'highpass', 0.13, this.musicGain);
      this._tone(210, 0.07, 'triangle', 0.1, this.musicGain, 120);
    }
    if (intense || i % 2 === 0) {
      this._noise(i % 4 === 2 ? 0.06 : 0.025, 7200, 'highpass', intense ? 0.048 : 0.032, this.musicGain);
    }

    // Syncopated driving bass (D minor power progression)
    const bassBars = [73.42, 73.42, 87.31, 73.42, 65.41, 65.41, 82.41, 98.0];
    if (i % 2 === 0) {
      const b = bassBars[Math.floor(i / 8) % bassBars.length];
      this._tone(b, 0.14, 'sawtooth', intense ? 0.12 : 0.1, this.musicGain, null, intense ? 900 : 620);
    }

    // FM-style synth lead / arcade guitar riff
    const lead = [
      293.66, 0, 349.23, 392.0, 440.0, 0, 392.0, 349.23,
      329.63, 0, 293.66, 329.63, 349.23, 0, 523.25, 440.0,
      587.33, 0, 523.25, 440.0, 392.0, 0, 440.0, 523.25,
      493.88, 0, 440.0, 392.0, 349.23, 329.63, 293.66, 0,
    ];
    if (i % 2 === 0) {
      const n = lead[Math.floor(i / 2) % lead.length];
      if (n > 0) {
        this._tone(n, 0.13, 'square', 0.048, this.musicGain, null, intense ? 2400 : 1700);
        if (intense) {
          // Octave harmony lead in Final Round / Low HP
          this._tone(n * 2, 0.11, 'sawtooth', 0.028, this.musicGain, null, 2800);
        }
      }
    }
  }

  playSfx(name) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const repeatPitch = 0.92 + Math.random() * 0.16;
    switch (name) {
      // Menu tactile clicks
      case 'menuMove':
        this._tone(620 * repeatPitch, 0.048, 'triangle', 0.11, this.sfxGain, 760 * repeatPitch);
        break;
      case 'menuConfirm':
        this._tone(520, 0.07, 'square', 0.09, this.sfxGain, 880, 2200);
        this._tone(780, 0.11, 'triangle', 0.11, this.sfxGain, 1046, null, 0.045);
        break;
      case 'menuBack':
        this._tone(440, 0.08, 'triangle', 0.11, this.sfxGain, 220);
        break;

      // Arcade Callout Impacts (zero TTS voice!)
      case 'roundCall':
        // Metallic gong + low sub swell
        this._tone(110, 0.9, 'sine', 0.34, this.sfxGain, 78);
        this._tone(277, 0.65, 'triangle', 0.16, this.sfxGain, 240);
        this._tone(415, 0.55, 'sawtooth', 0.09, this.sfxGain, 390, 900);
        this._noise(0.45, 900, 'bandpass', 0.16, this.sfxGain);
        break;
      case 'finalRoundCall':
        this._tone(98, 1.0, 'sawtooth', 0.24, this.sfxGain, 64, 480);
        this._tone(293, 0.7, 'triangle', 0.18, this.sfxGain, 260);
        this._tone(98, 0.9, 'sine', 0.36, this.sfxGain, 55, null, 0.22);
        this._noise(0.55, 1100, 'bandpass', 0.22, this.sfxGain, 0.12);
        break;
      case 'fightCall':
        // Punchy sub-bass drop + cymbal crash + brass power stab
        this._tone(190, 0.34, 'sine', 0.42, this.sfxGain, 42);
        this._tone(293.66, 0.28, 'sawtooth', 0.18, this.sfxGain, null, 1800);
        this._tone(440.0, 0.3, 'sawtooth', 0.16, this.sfxGain, null, 2000);
        this._noise(0.42, 4200, 'highpass', 0.2, this.sfxGain);
        break;
      case 'superCall':
      case 'superFlash':
        // Electric synth sweep + sub boom + shimmer
        this._tone(160, 0.36, 'sawtooth', 0.22, this.sfxGain, 980, 3200);
        this._tone(85, 0.52, 'sine', 0.38, this.sfxGain, 36);
        this._tone(1320, 0.32, 'triangle', 0.14, this.sfxGain, 1760, null, 0.12);
        this._noise(0.32, 3400, 'bandpass', 0.2, this.sfxGain, 0.06);
        break;
      case 'koCall':
      case 'koImpact':
        // Massive deep explosion + slow-mo pitch down tail + echo
        this._tone(180, 0.75, 'sawtooth', 0.32, this.sfxGain, 28, 700);
        this._tone(110, 0.85, 'sine', 0.44, this.sfxGain, 24);
        this._noise(0.65, 900, 'lowpass', 0.38, this.sfxGain);
        this._noise(0.55, 650, 'lowpass', 0.22, this.sfxGain, 0.28);
        break;
      case 'victoryCall':
        // Triumphant heroic synth-brass fanfare
        this._tone(293.66, 0.22, 'sawtooth', 0.16, this.sfxGain, null, 1800, 0);
        this._tone(369.99, 0.22, 'sawtooth', 0.16, this.sfxGain, null, 1800, 0.14);
        this._tone(440.0, 0.26, 'sawtooth', 0.17, this.sfxGain, null, 2000, 0.28);
        this._tone(587.33, 0.85, 'sawtooth', 0.2, this.sfxGain, null, 2200, 0.44);
        this._tone(293.66, 0.85, 'triangle', 0.22, this.sfxGain, null, null, 0.44);
        break;

      // Combat hits & defense
      case 'hitLight':
        this._noise(0.065, 2400, 'bandpass', 0.3, this.sfxGain);
        this._tone(220 * repeatPitch, 0.075, 'triangle', 0.28, this.sfxGain, 68 * repeatPitch);
        break;
      case 'hitHeavy':
        this._noise(0.14, 1600, 'lowpass', 0.38, this.sfxGain);
        this._noise(0.06, 3600, 'highpass', 0.2, this.sfxGain);
        this._tone(165 * repeatPitch, 0.19, 'sawtooth', 0.32, this.sfxGain, 38 * repeatPitch, 600);
        this._tone(110 * repeatPitch, 0.22, 'sine', 0.36, this.sfxGain, 34 * repeatPitch);
        break;
      case 'block':
      case 'blockLight':
        this._tone(840 * repeatPitch, 0.11, 'square', 0.13, this.sfxGain, 410 * repeatPitch, 2200);
        this._tone(1260 * repeatPitch, 0.09, 'triangle', 0.12, this.sfxGain, 620 * repeatPitch);
        this._noise(0.07, 4200, 'highpass', 0.16, this.sfxGain);
        break;
      case 'blockHeavy':
        this._tone(520 * repeatPitch, 0.18, 'triangle', 0.2, this.sfxGain, 170 * repeatPitch, 1700);
        this._tone(1040 * repeatPitch, 0.13, 'sine', 0.16, this.sfxGain, 460 * repeatPitch);
        this._noise(0.11, 2800, 'highpass', 0.2, this.sfxGain);
        break;
      case 'whiff':
      case 'whiffLight':
        this._noise(0.09, 1100, 'bandpass', 0.11, this.sfxGain, 0, 2.2);
        this._tone(560 * repeatPitch, 0.11, 'triangle', 0.055, this.sfxGain, 190 * repeatPitch, 1800);
        break;
      case 'whiffHeavy':
        this._noise(0.14, 1500, 'bandpass', 0.15, this.sfxGain, 0, 1.8);
        this._tone(300 * repeatPitch, 0.15, 'sawtooth', 0.08, this.sfxGain, 90 * repeatPitch, 1000);
        break;
      case 'swingLight':
        this._noise(0.07, 2600, 'highpass', 0.075, this.sfxGain, 0, 1.5);
        this._tone(720 * repeatPitch, 0.06, 'triangle', 0.07, this.sfxGain, 360 * repeatPitch);
        break;
      case 'swingHeavy':
        this._noise(0.12, 1800, 'bandpass', 0.12, this.sfxGain, 0, 1.4);
        this._tone(380 * repeatPitch, 0.12, 'sawtooth', 0.1, this.sfxGain, 130 * repeatPitch, 1100);
        break;
      case 'counter':
        this._tone(1480 * repeatPitch, 0.12, 'sine', 0.2, this.sfxGain, 920 * repeatPitch, 3200);
        this._tone(92, 0.2, 'sine', 0.25, this.sfxGain, 38);
        this._noise(0.055, 4200, 'highpass', 0.11, this.sfxGain);
        break;
      case 'error':
        this._tone(310, 0.12, 'triangle', 0.09, this.sfxGain, 180, 900);
        break;

      // Movement
      case 'step':
        this._noise(0.04, 420, 'lowpass', 0.06, this.sfxGain);
        this._tone(88 * repeatPitch, 0.045, 'sine', 0.06, this.sfxGain, 48 * repeatPitch);
        break;
      case 'jump':
        this._tone(180 * repeatPitch, 0.13, 'sine', 0.13, this.sfxGain, 440 * repeatPitch);
        this._noise(0.06, 1200, 'bandpass', 0.06, this.sfxGain);
        break;
      case 'dash':
        this._noise(0.11, 2200, 'bandpass', 0.16, this.sfxGain, 0, 1.8);
        this._tone(150 * repeatPitch, 0.09, 'triangle', 0.11, this.sfxGain, 68 * repeatPitch);
        break;
      case 'land':
        this._tone(96 * repeatPitch, 0.08, 'sine', 0.17, this.sfxGain, 42 * repeatPitch);
        this._noise(0.07, 520, 'lowpass', 0.12, this.sfxGain);
        break;
      case 'landHeavy':
        this._tone(82 * repeatPitch, 0.18, 'sine', 0.28, this.sfxGain, 28 * repeatPitch);
        this._noise(0.16, 420, 'lowpass', 0.22, this.sfxGain);
        break;

      // Signature Fighter Specials
      case 'chargeLoop':
        // Rising resonant ki/chakra/fury charge pulse
        this._tone(160, 0.25, 'triangle', 0.11, this.sfxGain, 320);
        this._tone(240, 0.24, 'sawtooth', 0.065, this.sfxGain, 480, 1200);
        this._noise(0.22, 1600, 'bandpass', 0.08, this.sfxGain, 0, 2.2);
        break;
      case 'meterFull':
        // Crisp arcade gold chord chime when energy hits 100%
        this._tone(587.33, 0.14, 'square', 0.09, this.sfxGain, null, 2600, 0);
        this._tone(880.0, 0.18, 'triangle', 0.13, this.sfxGain, null, null, 0.06);
        this._tone(1174.66, 0.34, 'triangle', 0.12, this.sfxGain, 1240, null, 0.12);
        break;
      case 'energyCharge':
        this._tone(200, 0.34, 'sawtooth', 0.14, this.sfxGain, 740, 2000);
        this._tone(300, 0.32, 'triangle', 0.1, this.sfxGain, 1100);
        break;
      case 'beamFire':
        this._noise(0.46, 2600, 'bandpass', 0.28, this.sfxGain);
        this._tone(520, 0.42, 'sawtooth', 0.18, this.sfxGain, 160, 1800);
        this._tone(130, 0.45, 'sine', 0.25, this.sfxGain, 64);
        break;
      case 'kiShot':
        this._tone(980 * repeatPitch, 0.2, 'sawtooth', 0.16, this.sfxGain, 2800 * repeatPitch, 3600);
        this._tone(520 * repeatPitch, 0.27, 'sine', 0.13, this.sfxGain, 180 * repeatPitch);
        this._noise(0.18, 3200, 'bandpass', 0.12, this.sfxGain, 0, 1.8);
        break;
      case 'batarang':
        this._tone(1320 * repeatPitch, 0.24, 'triangle', 0.15, this.sfxGain, 680 * repeatPitch, 3800);
        this._tone(1760 * repeatPitch, 0.2, 'sine', 0.08, this.sfxGain, 980 * repeatPitch, 4200, 0.035);
        this._noise(0.17, 4600, 'bandpass', 0.1, this.sfxGain, 0, 2.8);
        break;
      case 'batarangImpact':
        this._tone(1560 * repeatPitch, 0.11, 'square', 0.13, this.sfxGain, 520 * repeatPitch, 2600);
        this._noise(0.08, 3100, 'highpass', 0.16, this.sfxGain);
        break;
      case 'superBeamCharge':
        this._tone(115, 0.48, 'sawtooth', 0.2, this.sfxGain, 760, 1500);
        this._tone(230, 0.42, 'triangle', 0.12, this.sfxGain, 1180, 2600, 0.04);
        this._noise(0.38, 1900, 'bandpass', 0.1, this.sfxGain, 0.06, 1.8);
        break;
      case 'superBeamRoar': {
        const t0 = this.ctx.currentTime;
        const oscillator = this.ctx.createOscillator();
        const modulator = this.ctx.createOscillator();
        const modGain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        const envelope = this.ctx.createGain();
        oscillator.type = 'sawtooth';
        oscillator.frequency.setValueAtTime(120, t0);
        modulator.type = 'sine';
        modulator.frequency.setValueAtTime(7, t0);
        modGain.gain.setValueAtTime(24, t0);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1100, t0);
        envelope.gain.setValueAtTime(0.0001, t0);
        envelope.gain.linearRampToValueAtTime(0.24, t0 + 0.06);
        envelope.gain.setValueAtTime(0.2, t0 + 0.62);
        envelope.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.92);
        modulator.connect(modGain);
        modGain.connect(oscillator.frequency);
        oscillator.connect(filter);
        filter.connect(envelope);
        envelope.connect(this.sfxGain);
        oscillator.start(t0);
        modulator.start(t0);
        oscillator.stop(t0 + 0.95);
        modulator.stop(t0 + 0.95);
        break;
      }
      case 'superBeamImpact':
        this._tone(190, 0.36, 'sine', 0.34, this.sfxGain, 34);
        this._tone(860, 0.24, 'sawtooth', 0.18, this.sfxGain, 220, 2400);
        this._noise(0.3, 1100, 'lowpass', 0.26, this.sfxGain);
        break;
      case 'supernovaLaunch':
        this._tone(64, 0.62, 'sine', 0.32, this.sfxGain, 28);
        this._tone(220, 0.38, 'sawtooth', 0.16, this.sfxGain, 940, 1700);
        this._noise(0.38, 900, 'bandpass', 0.17, this.sfxGain, 0.05, 1.2);
        break;
      case 'supernovaImpact':
        this._tone(96, 0.68, 'sine', 0.4, this.sfxGain, 24);
        this._tone(330, 0.42, 'triangle', 0.24, this.sfxGain, 72, 900);
        this._noise(0.55, 820, 'lowpass', 0.32, this.sfxGain);
        this._noise(0.22, 3800, 'bandpass', 0.13, this.sfxGain, 0.07, 1.8);
        break;
      case 'shockwaveLaunch':
        this._tone(138, 0.42, 'sawtooth', 0.3, this.sfxGain, 30, 620);
        this._tone(72, 0.5, 'sine', 0.32, this.sfxGain, 24);
        this._noise(0.38, 620, 'lowpass', 0.24, this.sfxGain);
        break;
      case 'shockwaveImpact':
        this._tone(90, 0.32, 'sine', 0.3, this.sfxGain, 28);
        this._noise(0.28, 540, 'lowpass', 0.24, this.sfxGain);
        this._noise(0.15, 1700, 'bandpass', 0.1, this.sfxGain, 0.04, 1.5);
        break;
      case 'rasengan':
        this._tone(680, 0.28, 'sawtooth', 0.12, this.sfxGain, 1480, 2800);
        this._tone(1020, 0.3, 'sine', 0.12, this.sfxGain, 540);
        this._noise(0.32, 3200, 'bandpass', 0.22, this.sfxGain, 0, 2.5);
        break;
      case 'thunderclap':
        this._noise(0.28, 1800, 'highpass', 0.34, this.sfxGain);
        this._tone(150, 0.38, 'sawtooth', 0.28, this.sfxGain, 32, 520);
        this._tone(92, 0.42, 'sine', 0.34, this.sfxGain, 26);
        break;
      case 'seismicSlam':
        this._tone(120, 0.56, 'sine', 0.42, this.sfxGain, 22);
        this._noise(0.55, 580, 'lowpass', 0.38, this.sfxGain);
        this._noise(0.25, 2200, 'bandpass', 0.22, this.sfxGain, 0.08);
        break;
      case 'teleport':
        this._tone(1120, 0.08, 'sine', 0.16, this.sfxGain, 280);
        this._tone(340, 0.1, 'triangle', 0.14, this.sfxGain, 1480, null, 0.035);
        this._noise(0.08, 5200, 'highpass', 0.14, this.sfxGain);
        break;
      case 'explosion':
        this._noise(0.45, 720, 'lowpass', 0.38, this.sfxGain);
        this._tone(120, 0.42, 'sawtooth', 0.26, this.sfxGain, 28, 500);
        break;

      // Cutscene & Arena ambience (registered so skip silences immediately)
      case 'bootStart':
        this._tone(523.25, 0.09, 'square', 0.1, this.sfxGain, 659.25, 2400, 0);
        this._tone(783.99, 0.14, 'triangle', 0.13, this.sfxGain, 1046.5, null, 0.06);
        this._tone(1046.5, 0.26, 'triangle', 0.11, this.sfxGain, null, null, 0.13);
        break;
      case 'thunder':
        this._noise(0.7, 720, 'lowpass', 0.28, this.sfxGain, 0, 1, this.currentTrack === 'cutscene');
        this._tone(72, 0.55, 'sawtooth', 0.14, this.sfxGain, 26, 260, 0, this.currentTrack === 'cutscene');
        break;
      case 'cutsceneRift':
        this._tone(110, 1.1, 'sawtooth', 0.13, this.sfxGain, 380, 1200, 0, true);
        this._noise(0.85, 1400, 'bandpass', 0.16, this.sfxGain, 0, 1.6, true);
        break;
      case 'doomEyes':
        this._tone(196, 0.24, 'sawtooth', 0.16, this.sfxGain, 980, 2600, 0, true);
        this._tone(73.42, 0.65, 'sine', 0.28, this.sfxGain, 48, null, 0, true);
        this._noise(0.28, 3800, 'bandpass', 0.18, this.sfxGain, 0, 2.2, true);
        break;
      case 'doomSurge':
        this._tone(92, 0.9, 'sawtooth', 0.18, this.sfxGain, 185, 680, 0, true);
        this._tone(138, 0.85, 'triangle', 0.14, this.sfxGain, 276, null, 0, true);
        this._noise(0.7, 980, 'lowpass', 0.2, this.sfxGain, 0, 1, true);
        break;
      case 'forgeCharge':
        this._tone(110, 1.65, 'sawtooth', 0.12, this.sfxGain, 660, 2100, 0, true);
        this._tone(165, 1.6, 'triangle', 0.1, this.sfxGain, 880, null, 0.05, true);
        this._noise(1.5, 1600, 'bandpass', 0.12, this.sfxGain, 0, 2.4, true);
        break;
      case 'forgeBolt':
        this._noise(0.18, 3200, 'highpass', 0.16, this.sfxGain, 0, 1.5, true);
        this._tone(860, 0.14, 'sawtooth', 0.09, this.sfxGain, 220, 2400, 0, true);
        break;
      case 'forgeExplosion':
        this._tone(160, 0.95, 'sine', 0.44, this.sfxGain, 24, null, 0, true);
        this._tone(120, 0.85, 'sawtooth', 0.28, this.sfxGain, 28, 620, 0, true);
        this._noise(0.9, 980, 'lowpass', 0.36, this.sfxGain, 0, 1, true);
        this._noise(0.65, 2800, 'bandpass', 0.2, this.sfxGain, 0.08, 1.5, true);
        break;
      case 'portalWarp':
        this._tone(320, 0.18, 'sine', 0.13, this.sfxGain, 1180, null, 0, true);
        this._tone(1180, 0.12, 'triangle', 0.09, this.sfxGain, 440, null, 0.07, true);
        this._noise(0.14, 2800, 'bandpass', 0.09, this.sfxGain, 0, 2.0, true);
        break;
      case 'cutsceneFinale':
        this._tone(73.42, 1.8, 'sawtooth', 0.15, this.sfxGain, 68, 520, 0, true);
        this._tone(146.83, 1.7, 'sawtooth', 0.12, this.sfxGain, null, 1100, 0, true);
        this._tone(220.0, 1.7, 'triangle', 0.11, this.sfxGain, null, 1400, 0.04, true);
        this._tone(293.66, 1.8, 'triangle', 0.1, this.sfxGain, null, 1600, 0.08, true);
        this._noise(0.7, 2200, 'bandpass', 0.14, this.sfxGain, 0, 1.2, true);
        break;
      case 'typeBlip':
        this._tone(640 + Math.random() * 80, 0.026, 'triangle', 0.045, this.sfxGain, 720, 1800, 0, true);
        break;
      case 'deadpoolSlide':
        this._tone(480, 0.22, 'sawtooth', 0.14, this.sfxGain, 180, 1500);
        this._tone(260, 0.26, 'sine', 0.24, this.sfxGain, 72, null, 0.12);
        this._noise(0.16, 1300, 'bandpass', 0.1, this.sfxGain, 0, 1.6);
        break;
      case 'deadpoolBlip':
        this._tone(820 + Math.random() * 420, 0.035, 'square', 0.055, this.sfxGain, 520, 2600);
        break;
      case 'deadpoolCelebration':
        this._tone(523.25, 0.16, 'triangle', 0.11, this.sfxGain, null, 2200);
        this._tone(659.25, 0.2, 'triangle', 0.12, this.sfxGain, null, 2400, 0.06);
        this._tone(783.99, 0.34, 'sine', 0.13, this.sfxGain, 1046.5, 2800, 0.13);
        break;
      default:
        break;
    }
  }
}
