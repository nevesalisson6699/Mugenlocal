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
    };
    this._loadSettings();

    this.currentTrack = 'none';
    this.battleIntense = false;
    this.musicTimer = null;
    this.musicStep = 0;
    this.externalAudio = null;
    this.externalFailed = new Set();
  }

  _loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.master === 'number') this.settings.master = parsed.master;
        if (typeof parsed.sfx === 'number') this.settings.sfx = parsed.sfx;
        if (typeof parsed.music === 'number') this.settings.music = parsed.music;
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
    this.masterGain.gain.setTargetAtTime(this.settings.master, now, 0.02);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfx, now, 0.02);
    this.musicGain.gain.setTargetAtTime(this.settings.music * 0.48, now, 0.04);
    if (this.externalAudio) {
      this.externalAudio.volume = Math.max(0, Math.min(1, this.settings.master * this.settings.music));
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
    this.currentTrack = track;
    this.musicStep = 0;
    this._stopMusic();
    if (track !== 'none' && this.ctx && this.ctx.state === 'running') {
      this._startMusic();
    }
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

    // Dynamic tempo: Battle accelerates from ~146 BPM to ~164 BPM when HP < 30% or Final Round
    const stepMs =
      this.currentTrack === 'battle'
        ? (this.battleIntense ? 91 : 103)
        : 260;

    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      if (this.currentTrack === 'menu') {
        this._playMenuStep(this.musicStep++);
      } else if (this.currentTrack === 'battle') {
        this._playBattleStep(this.musicStep++);
      }
    }, stepMs);
  }

  _tone(freq, dur, type = 'sawtooth', gain = 0.14, dest = this.musicGain, slideTo = null, filterFreq = null, delay = 0) {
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
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  _noise(dur, filterFreq = 1200, filterType = 'lowpass', gain = 0.18, dest = this.sfxGain, delay = 0, q = 1) {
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
    src.start(t0, Math.random() * 0.4, dur + 0.04);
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
    switch (name) {
      // Menu tactile clicks
      case 'menuMove':
        this._tone(620, 0.048, 'triangle', 0.11, this.sfxGain, 760);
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
        this._tone(220, 0.075, 'triangle', 0.28, this.sfxGain, 68);
        break;
      case 'hitHeavy':
        this._noise(0.14, 1600, 'lowpass', 0.38, this.sfxGain);
        this._noise(0.06, 3600, 'highpass', 0.2, this.sfxGain);
        this._tone(165, 0.19, 'sawtooth', 0.32, this.sfxGain, 38, 600);
        this._tone(110, 0.22, 'sine', 0.36, this.sfxGain, 34);
        break;
      case 'block':
        this._tone(840, 0.11, 'square', 0.13, this.sfxGain, 410, 2200);
        this._tone(1260, 0.09, 'triangle', 0.12, this.sfxGain, 620);
        this._noise(0.07, 4200, 'highpass', 0.16, this.sfxGain);
        break;
      case 'whiff':
        this._noise(0.09, 1100, 'bandpass', 0.11, this.sfxGain, 0, 2.2);
        break;

      // Movement
      case 'step':
        this._noise(0.04, 420, 'lowpass', 0.06, this.sfxGain);
        this._tone(88, 0.045, 'sine', 0.06, this.sfxGain, 48);
        break;
      case 'jump':
        this._tone(180, 0.13, 'sine', 0.13, this.sfxGain, 440);
        this._noise(0.06, 1200, 'bandpass', 0.06, this.sfxGain);
        break;
      case 'dash':
        this._noise(0.11, 2200, 'bandpass', 0.16, this.sfxGain, 0, 1.8);
        this._tone(150, 0.09, 'triangle', 0.11, this.sfxGain, 68);
        break;
      case 'land':
        this._tone(96, 0.08, 'sine', 0.17, this.sfxGain, 42);
        this._noise(0.07, 520, 'lowpass', 0.12, this.sfxGain);
        break;
      case 'landHeavy':
        this._tone(82, 0.18, 'sine', 0.28, this.sfxGain, 28);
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

      // Cutscene & Arena ambience
      case 'thunder':
        this._noise(0.7, 720, 'lowpass', 0.28, this.sfxGain);
        this._tone(72, 0.55, 'sawtooth', 0.14, this.sfxGain, 26, 260);
        break;
      case 'cutsceneRift':
        this._tone(140, 0.85, 'sawtooth', 0.12, this.sfxGain, 420, 1200);
        this._noise(0.6, 1500, 'bandpass', 0.14, this.sfxGain);
        break;
      case 'doomSurge':
        this._tone(92, 0.9, 'sawtooth', 0.18, this.sfxGain, 185, 680);
        this._tone(138, 0.85, 'triangle', 0.14, this.sfxGain, 276);
        this._noise(0.7, 980, 'lowpass', 0.2, this.sfxGain);
        break;
      default:
        break;
    }
  }
}
