/**
 * MUGEN: BATTLEWORLD — Cutscene Cinematográfica em 5 Atos (`512×288`, v0.5.7-beta)
 *
 * Zero retângulos de brilho (`createRadialGradient` + anéis circulares + relâmpagos curvos).
 * Dr. Doom desenhado sempre íntegro (`cutscene.png` / `cutscene_cast.png`, sem fatiar).
 * Duração: 21s, 100% pulável com Espaço / Enter / ESC / Clique / Start.
 */

import { drawDrDoomArt } from './charArt.js';
import { spriteLoader } from './spriteLoader.js';

const ACTS = [
  {
    act: 1,
    start: 0.0,
    end: 4.0,
    text: 'As fronteiras do multiverso ruíram. Mundos inteiros colidem à beira da extinção...',
  },
  {
    act: 2,
    start: 4.0,
    end: 8.0,
    text: 'No caos do fim dos tempos, apenas uma mente ousou reivindicar o destino: Victor Von Doom.',
  },
  {
    act: 3,
    start: 8.0,
    end: 13.0,
    text: 'Com ciência absoluta e poder arcano, ele fundiu os fragmentos de cada realidade em um só mundo.',
  },
  {
    act: 4,
    start: 13.0,
    end: 17.5,
    text: 'Dos quatro cantos do multiverso, os maiores guerreiros foram arrancados de seus mundos para lutar.',
  },
  {
    act: 5,
    start: 17.5,
    end: 21.0,
    text: 'Apenas um universo sobreviverá. Lute... ou ajoelhe-se diante de Doom.',
  },
];

const SUMMON_FIGHTERS = [
  { id: 'goku', color: '#f97316', angle: -2.65 },
  { id: 'naruto', color: '#facc15', angle: -1.95 },
  { id: 'luffy', color: '#ef4444', angle: -1.18 },
  { id: 'hulk', color: '#22c55e', angle: -0.46 },
  { id: 'sonic', color: '#38bdf8', angle: 0.38 },
  { id: 'spiderman', color: '#e11d48', angle: 1.15 },
  { id: 'striker', color: '#a855f7', angle: 1.98 },
  { id: 'brawler', color: '#f43f5e', angle: 2.68 },
];

export class CutsceneEngine {
  constructor(audio) {
    this.audio = audio;
    this.duration = 21.0;
    this.elapsed = 0;
    this.finished = false;
    this.fadingOut = false;
    this.fadeTimer = 0;

    this.currentAct = 0;
    this.lastSubtitleChar = 0;
    this.lastActForType = 0;
    this.portraitsDrawn = 0;

    // One-shot cinematic SFX triggers
    this.sfxFlags = new Set();

    // 3 parallax starfield layers
    this.starsDeep = Array.from({ length: 64 }, (_, i) => ({
      x: (i * 83 + 17) % 512,
      y: (i * 53 + 11) % 288,
      r: 0.7 + (i % 3) * 0.25,
      phase: i * 0.9,
    }));
    this.starsMid = Array.from({ length: 42 }, (_, i) => ({
      x: (i * 127 + 41) % 512,
      y: (i * 71 + 29) % 288,
      r: 1.0 + (i % 2) * 0.5,
      phase: i * 1.3,
    }));
    this.dustStreaks = Array.from({ length: 24 }, (_, i) => ({
      x: (i * 97) % 512,
      y: (i * 67 + 19) % 288,
      len: 10 + (i % 4) * 6,
      spd: 22 + (i % 5) * 9,
      alpha: 0.14 + (i % 3) * 0.08,
    }));

    this.worlds = [
      { id: 'volcanic', sx: 62, sy: 68, size: 38, color: '#f97316', light: '#fdba74', dark: '#9a3412' },
      { id: 'ice', sx: 452, sy: 66, size: 36, color: '#38bdf8', light: '#bae6fd', dark: '#0369a1' },
      { id: 'earth', sx: 78, sy: 194, size: 38, color: '#22c55e', light: '#86efac', dark: '#14532d' },
      { id: 'void_planet', sx: 432, sy: 196, size: 40, color: '#a855f7', light: '#e9d5ff', dark: '#581c87' },
      { id: 'ringed', sx: 184, sy: 48, size: 44, color: '#f59e0b', light: '#fcd34d', dark: '#78350f' },
      { id: 'crimson', sx: 334, sy: 50, size: 34, color: '#ef4444', light: '#fca5a5', dark: '#7f1d1d' },
      { id: 'desert', sx: 162, sy: 218, size: 34, color: '#eab308', light: '#fde047', dark: '#713f12' },
      { id: 'namek_planet', sx: 350, sy: 216, size: 34, color: '#14b8a6', light: '#5eead4', dark: '#115e59' },
      { id: 'gamma_planet', sx: 256, sy: 42, size: 32, color: '#4ade80', light: '#bef264', dark: '#052e16' },
    ];
  }

  start() {
    this.elapsed = 0;
    this.finished = false;
    this.fadingOut = false;
    this.fadeTimer = 0;
    this.currentAct = 0;
    this.lastSubtitleChar = 0;
    this.lastActForType = 0;
    this.portraitsDrawn = 0;
    this.sfxFlags.clear();
    if (this.audio) {
      this.audio.setMusicTrack('cutscene');
      this.audio.setCutsceneAct(1);
    }
  }

  skip() {
    if (this.finished || this.fadingOut) return;
    if (this.elapsed < 0.25) return; // guard against accidental click/key carry-over from Boot screen
    this.fadingOut = true;
    this.fadeTimer = 0;
    if (this.audio) {
      this.audio.stopCutsceneAudio();
      this.audio.playSfx('menuConfirm');
    }
  }

  isFinished() {
    return this.finished;
  }

  _getActDef(t) {
    for (const a of ACTS) {
      if (t >= a.start && t < a.end) return a;
    }
    return ACTS[ACTS.length - 1];
  }

  getDebugState() {
    const actDef = this._getActDef(this.elapsed);
    return {
      elapsed: Number(this.elapsed.toFixed(2)),
      duration: this.duration,
      act: actDef.act,
      finished: this.finished,
      fadingOut: this.fadingOut,
      subtitleCharsShown: this.lastSubtitleChar,
      portraitsDrawn: this.portraitsDrawn,
    };
  }

  _once(key, sfxName) {
    if (this.sfxFlags.has(key)) return;
    this.sfxFlags.add(key);
    if (this.audio && !this.fadingOut) this.audio.playSfx(sfxName);
  }

  update(dt) {
    if (this.finished) return;
    const safeDt = Math.min(0.1, Math.max(0, Number(dt) || 0));

    if (this.fadingOut) {
      this.fadeTimer += safeDt;
      if (this.fadeTimer >= 0.28) {
        this.finished = true;
        if (this.audio) this.audio.stopCutsceneAudio();
      }
      return;
    }

    this.elapsed += safeDt;
    const t = this.elapsed;
    const actDef = this._getActDef(t);

    if (this.currentAct !== actDef.act) {
      this.currentAct = actDef.act;
      if (this.audio) this.audio.setCutsceneAct(this.currentAct);
    }

    // Synchronized cinematic SFX per act
    if (t >= 0.35) this._once('act1_rift', 'cutsceneRift');
    if (t >= 2.2) this._once('act1_surge', 'doomSurge');

    if (t >= 4.05) this._once('act2_thunder', 'thunder');
    if (t >= 5.2) this._once('act2_eyes', 'doomEyes');

    if (t >= 8.1) this._once('act3_charge', 'forgeCharge');
    if (t >= 8.7) this._once('act3_bolt1', 'forgeBolt');
    if (t >= 9.6) this._once('act3_bolt2', 'forgeBolt');
    if (t >= 10.6) this._once('act3_boom', 'forgeExplosion');

    if (t >= 13.0) {
      const local4 = t - 13.0;
      SUMMON_FIGHTERS.forEach((_, idx) => {
        if (local4 >= idx * 0.46) {
          this._once(`act4_portal_${idx}`, 'portalWarp');
        }
      });
    }

    if (t >= 17.55) this._once('act5_finale', 'cutsceneFinale');

    // Typewriter letter reveal + crisp soft blip SFX (every 2 chars)
    if (this.lastActForType !== actDef.act) {
      this.lastActForType = actDef.act;
      this.lastSubtitleChar = 0;
    }
    const actLocal = Math.max(0, t - actDef.start - 0.12);
    const actDur = Math.max(0.5, (actDef.end - actDef.start) - 0.75);
    const charsTarget = Math.min(actDef.text.length, Math.floor((actLocal / actDur) * actDef.text.length * 1.18));
    if (charsTarget > this.lastSubtitleChar) {
      const newChar = actDef.text[charsTarget - 1];
      if (this.audio && charsTarget % 2 === 0 && newChar && newChar !== ' ') {
        this.audio.playSfx('typeBlip');
      }
      this.lastSubtitleChar = charsTarget;
    }

    if (this.elapsed >= this.duration) {
      this.fadingOut = true;
      this.fadeTimer = 0;
    }
  }

  // -------------------- Soft Circular Lighting & Energy Helpers --------------------

  _drawRadialGlow(ctx, cx, cy, radius, innerColor, midColor = null, outerColor = 'rgba(0,0,0,0)') {
    if (radius <= 0.5) return;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    grad.addColorStop(0, innerColor);
    if (midColor) grad.addColorStop(0.45, midColor);
    grad.addColorStop(1, outerColor);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawShockRing(ctx, cx, cy, radius, color, lineWidth = 2, alpha = 1) {
    if (radius <= 1 || alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawStarfield(ctx, w, h, t, panX = 0, panY = 0, tintColor = 'rgba(16, 185, 129, 0.14)') {
    // Deep cosmic space backdrop + soft nebula gradients (zero rectangular bands!)
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#02040a');
    bg.addColorStop(0.5, '#07111a');
    bg.addColorStop(1, '#020509');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    this._drawRadialGlow(ctx, w * 0.5 + panX * 0.12, h * 0.42 + panY * 0.1, 210, tintColor, 'rgba(15, 23, 42, 0.12)');
    this._drawRadialGlow(ctx, w * 0.18 + panX * 0.08, h * 0.25, 120, 'rgba(88, 28, 135, 0.16)');
    this._drawRadialGlow(ctx, w * 0.84 + panX * 0.08, h * 0.65, 130, 'rgba(14, 116, 144, 0.14)');

    // Layer 1: Deep dim stars
    for (const s of this.starsDeep) {
      const x = ((s.x + panX * 0.15) % w + w) % w;
      const y = ((s.y + panY * 0.15) % h + h) % h;
      const tw = 0.35 + 0.3 * Math.sin(t * 1.4 + s.phase);
      ctx.fillStyle = `rgba(148, 163, 184, ${tw.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Layer 2: Mid twinkling stars
    for (const s of this.starsMid) {
      const x = ((s.x + panX * 0.35) % w + w) % w;
      const y = ((s.y + panY * 0.35) % h + h) % h;
      const tw = 0.55 + 0.42 * Math.sin(t * 2.8 + s.phase);
      ctx.fillStyle = `rgba(226, 232, 240, ${tw.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Layer 3: Foreground cosmic dust streaks
    ctx.save();
    ctx.lineCap = 'round';
    for (const d of this.dustStreaks) {
      const x = ((d.x - t * d.spd + panX * 0.65) % (w + 40) + (w + 40)) % (w + 40) - 20;
      const y = ((d.y + panY * 0.45) % h + h) % h;
      ctx.strokeStyle = `rgba(134, 239, 172, ${d.alpha.toFixed(2)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + d.len, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawDimensionalRift(ctx, x1, y1, x2, y2, color, t, seed) {
    const segs = 9;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const edgeFade = Math.sin(u * Math.PI);
      const nx = -(y2 - y1);
      const ny = x2 - x1;
      const nLen = Math.hypot(nx, ny) || 1;
      const wave = (Math.sin(u * 14 + t * 9 + seed) * 6 + Math.cos(u * 23 - t * 12 + seed * 2) * 3) * edgeFade;
      pts.push({
        x: x1 + (x2 - x1) * u + (nx / nLen) * wave,
        y: y1 + (y2 - y1) * u + (ny / nLen) * wave,
      });
    }

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Outer soft colored tear glow
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 10;
    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();

    // Inner bright rift energy
    ctx.globalAlpha = 0.78;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Crisp white dimensional core
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.92;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  _drawCurvedLightning(ctx, x1, y1, x2, y2, color, seed, branches = 1, thickness = 1.8) {
    const segs = 10;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = -dy / dist;
    const ny = dx / dist;
    const curveBend = Math.sin(seed * 2.1) * Math.min(28, dist * 0.22);

    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const arc = Math.sin(u * Math.PI);
      const jitter = (Math.sin(seed * 31 + i * 7.3) * 6.5 + Math.cos(seed * 19 + i * 11.7) * 3.5) * arc;
      pts.push({
        x: x1 + dx * u + nx * (curveBend * arc + jitter),
        y: y1 + dy * u + ny * (curveBend * arc + jitter),
      });
    }

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer emerald glow pass
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = thickness * 3.8;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();

    // Main bright arc
    ctx.globalAlpha = 0.92;
    ctx.lineWidth = thickness;
    ctx.stroke();

    // Hot white core
    ctx.strokeStyle = '#ecfdf5';
    ctx.globalAlpha = 0.95;
    ctx.lineWidth = Math.max(0.8, thickness * 0.45);
    ctx.stroke();

    // Secondary forked branches
    for (let b = 0; b < branches; b++) {
      const forkIdx = 3 + ((b * 3 + Math.floor(seed * 5)) % 4);
      const origin = pts[Math.min(pts.length - 2, forkIdx)];
      const angle = Math.atan2(dy, dx) + (b % 2 === 0 ? 0.55 : -0.55) + Math.sin(seed * 13 + b) * 0.25;
      const blen = 14 + ((b * 9 + Math.floor(seed * 7)) % 14);
      const midX = origin.x + Math.cos(angle) * (blen * 0.55) + Math.sin(seed * 23 + b) * 4;
      const midY = origin.y + Math.sin(angle) * (blen * 0.55) + Math.cos(seed * 17 + b) * 4;
      const endX = origin.x + Math.cos(angle) * blen;
      const endY = origin.y + Math.sin(angle) * blen;

      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y);
      ctx.lineTo(midX, midY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawPlanetSprite(ctx, id, cx, cy, targetH, opts = {}) {
    const img = spriteLoader.getPlanet(id);
    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
      const ratio = img.naturalWidth / img.naturalHeight;
      const dh = Math.max(4, Math.round(targetH));
      const dw = Math.max(4, Math.round(dh * ratio));
      ctx.save();
      if (typeof opts.alpha === 'number') ctx.globalAlpha = opts.alpha;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, Math.round(cx - dw * 0.5), Math.round(cy - dh * 0.5), dw, dh);
      ctx.restore();
      return true;
    }
    // Clean circular fallback planet (zero rectangles!)
    this._drawRadialGlow(ctx, cx, cy, targetH * 0.5, opts.light || '#94a3b8', opts.color || '#334155', opts.dark || '#0f172a');
    return false;
  }

  _drawBattleworld(ctx, cx, cy, diameter, t, showFortress = false) {
    const r = diameter * 0.5;
    // Soft circular emerald-cosmic aura halo
    this._drawRadialGlow(ctx, cx, cy, r * 2.15, 'rgba(34, 197, 94, 0.34)', 'rgba(16, 185, 129, 0.12)');
    this._drawRadialGlow(ctx, cx, cy, r * 1.32, 'rgba(134, 239, 172, 0.32)', 'rgba(34, 197, 94, 0.08)');

    // Tilted elliptical glowing energy ring behind planet
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.18);
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.52)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.48, r * 0.38, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Actual pixel-art Battleworld core sprite (intact!)
    this._drawPlanetSprite(ctx, 'battleworld_core', cx, cy, diameter, {
      dark: '#0f172a',
      color: '#16a34a',
      light: '#86efac',
    });

    // Optional fortress silhouette on crest in Act 5
    if (showFortress) {
      ctx.save();
      ctx.fillStyle = '#040812';
      const topY = cy - r + 4;
      ctx.beginPath();
      ctx.moveTo(cx - 20, topY + 4);
      ctx.lineTo(cx - 16, topY - 10);
      ctx.lineTo(cx - 9, topY - 8);
      ctx.lineTo(cx - 4, topY - 22);
      ctx.lineTo(cx, topY - 26);
      ctx.lineTo(cx + 4, topY - 22);
      ctx.lineTo(cx + 9, topY - 8);
      ctx.lineTo(cx + 16, topY - 10);
      ctx.lineTo(cx + 20, topY + 4);
      ctx.closePath();
      ctx.fill();
      this._drawRadialGlow(ctx, cx, topY - 16, 12, 'rgba(134, 239, 172, 0.78)', 'rgba(34, 197, 94, 0.2)');
      ctx.restore();
    }

    // Front half of tilted energy ring + orbiting circular energy shards
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.18);
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.48, r * 0.38, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < 6; i++) {
      const a = t * 1.3 + (i * Math.PI * 2) / 6;
      const fx = cx + Math.cos(a) * r * 1.42;
      const fy = cy + Math.sin(a) * r * 0.36;
      this._drawRadialGlow(ctx, fx, fy, 4.5, '#ecfdf5', i % 2 === 0 ? 'rgba(74, 222, 128, 0.55)' : 'rgba(56, 189, 248, 0.45)');
    }
  }

  _drawWindParticles(ctx, cx, cy, spreadW, spreadH, t) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const phase = ((t * 1.8 + i * 0.19) % 1);
      const px = cx - spreadW * 0.6 + phase * spreadW * 1.25;
      const py = cy - spreadH * 0.5 + ((i * 29) % Math.max(20, Math.round(spreadH)));
      const alpha = Math.sin(phase * Math.PI) * 0.45;
      ctx.strokeStyle = i % 2 === 0 ? `rgba(134, 239, 172, ${alpha.toFixed(2)})` : `rgba(148, 163, 184, ${(alpha * 0.7).toFixed(2)})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(px - 14, py + 2);
      ctx.lineTo(px + 8, py - 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // -------------------- 5 Cinematic Acts --------------------

  _renderAct1(ctx, w, h, t) {
    const p = Math.min(1, t / 4.0);
    const ease = p * p * (3 - 2 * p);
    const cx = w * 0.5;
    const cy = 128;

    this._drawStarfield(ctx, w, h, t, -t * 14, Math.sin(t) * 6, 'rgba(249, 115, 22, 0.16)');

    // 4 jagged curved dimensional rifts tearing space open
    this._drawDimensionalRift(ctx, 22, 42, 168, 92, '#f97316', t, 1.1);
    this._drawDimensionalRift(ctx, 492, 40, 344, 96, '#38bdf8', t, 2.7);
    this._drawDimensionalRift(ctx, 40, 212, 174, 168, '#22c55e', t, 4.3);
    this._drawDimensionalRift(ctx, 476, 208, 340, 164, '#a855f7', t, 5.9);

    // Central instability vortex
    this._drawRadialGlow(ctx, cx, cy, 48 + ease * 58, 'rgba(255,255,255,0.55)', 'rgba(34, 197, 94, 0.25)');
    this._drawShockRing(ctx, cx, cy, 24 + ((t * 58) % 90), '#4ade80', 1.6, Math.max(0, 0.5 - ((t * 58) % 90) / 180));

    // 9 real planet sprites orbiting unstably & spiraling toward collision
    for (let i = 0; i < this.worlds.length; i++) {
      const wd = this.worlds[i];
      const wobbleAngle = t * (0.4 + (i % 3) * 0.12) + i * 0.7;
      const sx = wd.sx + Math.cos(wobbleAngle) * (8 * (1 - ease));
      const sy = wd.sy + Math.sin(wobbleAngle) * (6 * (1 - ease));
      const x = sx + (cx - sx) * ease * 0.78;
      const y = sy + (cy - sy) * ease * 0.78;

      // Soft curved fiery energy trail behind moving planet
      ctx.save();
      ctx.strokeStyle = wd.color;
      ctx.lineWidth = 5 * (1 - ease * 0.35);
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.28 + ease * 0.25;
      ctx.beginPath();
      ctx.moveTo(x + (sx - x) * 0.38, y + (sy - y) * 0.38);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.restore();

      this._drawRadialGlow(ctx, x, y, wd.size * 0.78, `${wd.color}55`, `${wd.color}18`);
      this._drawPlanetSprite(ctx, wd.id, x, y, wd.size * (1 - ease * 0.18), wd);
    }

    // Climax flash transitioning into Act 2 cut
    if (p > 0.84) {
      const a = ((p - 0.84) / 0.16) * 0.75;
      ctx.fillStyle = `rgba(236, 253, 245, ${a.toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  _renderAct2(ctx, w, h, t) {
    const localT = t - 4.0;
    const p = Math.min(1, localT / 4.0);
    const cx = w * 0.5;

    this._drawStarfield(ctx, w, h, t, localT * 6, -localT * 4, 'rgba(21, 128, 61, 0.26)');

    // Dramatic dark background lightning flashing behind Doom
    if (Math.sin(localT * 6.5) > 0.65 || (localT >= 1.15 && localT <= 1.55)) {
      this._drawCurvedLightning(ctx, 88, 18, 206, 178, '#22c55e', Math.floor(localT * 10) + 1.2, 2, 1.5);
      this._drawCurvedLightning(ctx, 434, 24, 316, 176, '#4ade80', Math.floor(localT * 10) + 4.7, 2, 1.5);
    }

    // Slow dramatic close-up zoom focusing on Doom's hood & mask
    const doomImg = spriteLoader.getCutscene('doom');
    const zoom = 1.65 + p * 0.42;
    const bob = Math.sin(localT * 2.4) * 2.8;
    const dH = 144 * zoom;
    const dW = 96 * zoom;
    // Align upper hood/mask nicely centered inside letterbox window (top 20..244)
    const drawX = Math.round(cx - dW * 0.62);
    const drawY = Math.round(28 + bob - p * 12);

    this._drawRadialGlow(ctx, cx, 118, 118 + p * 26, 'rgba(34, 197, 94, 0.34)', 'rgba(6, 78, 59, 0.16)');
    this._drawWindParticles(ctx, cx, 128, 260, 140, localT);

    if (doomImg && doomImg.naturalWidth > 0) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(doomImg, drawX, drawY, Math.round(dW), Math.round(dH));
      ctx.restore();
    } else {
      drawDrDoomArt(ctx, cx, 260, 2.5, localT);
    }

    // Soft vignette shadow around edges focusing attention on mask
    const vig = ctx.createRadialGradient(cx, 108, 42, cx, 126, 265);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(2, 4, 10, 0.78)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // Emerald eyes ignite at t = 5.2s (localT = 1.2s) using EXACT cutscene.png mask slits!
    if (localT >= 1.15) {
      const glow = Math.min(1, (localT - 1.15) / 0.35);
      const pulse = 0.85 + Math.sin(localT * 14) * 0.15;
      const ex1 = drawX + dW * (69 / 96);
      const ey1 = drawY + dH * (10 / 144);
      const ex2 = drawX + dW * (74 / 96);
      const ey2 = drawY + dH * (10 / 144);

      this._drawRadialGlow(ctx, ex1, ey1, 14 * glow * pulse, 'rgba(236, 253, 245, 0.95)', 'rgba(34, 197, 94, 0.52)');
      this._drawRadialGlow(ctx, ex2, ey2, 14 * glow * pulse, 'rgba(236, 253, 245, 0.95)', 'rgba(34, 197, 94, 0.52)');

      // Expanding subtle shockwave ring on ignition moment
      if (localT < 2.1) {
        const ringP = (localT - 1.15) / 0.95;
        this._drawShockRing(ctx, (ex1 + ex2) * 0.5, ey1, 8 + ringP * 76, '#4ade80', 1.8, (1 - ringP) * 0.65);
      }
    }
  }

  _renderAct3(ctx, w, h, t) {
    const localT = t - 8.0;
    const cx = w * 0.5;
    // STRICT FRAMING: Battleworld high above (y=76, dia=74 -> bottom=113) vs Doom hood (y=156) = 43px clear gap!
    const coreY = 76;
    const mergeTime = 2.6; // localT >= 2.6s -> t = 10.6s collision explosion!

    this._drawStarfield(ctx, w, h, t, Math.sin(localT * 0.9) * 10, -localT * 5, 'rgba(34, 197, 94, 0.22)');

    // Doom intact cast pose anchored low & centered (bottomY = 248, height = 92 -> head top y=156)
    const castImg = spriteLoader.getCutsceneLayer('doom', 'cast') || spriteLoader.getCutscene('doom');
    const isCastSprite = castImg === spriteLoader.getCutsceneLayer('doom', 'cast');
    const bob = Math.sin(localT * 3.0) * 2.0;
    const dH = 92;
    const dW = isCastSprite ? 92 : Math.round(dH * (96 / 144));
    const drawX = Math.round(cx - dW * (isCastSprite ? 0.56 : 0.5));
    const drawY = Math.round(248 - dH + bob);

    // Exact gauntlet palm coordinates matching 144x144 cutscene_cast.png
    const leftHand = isCastSprite
      ? [drawX + dW * (33 / 144), drawY + dH * (18 / 144)]
      : [cx - 22, drawY + 22];
    const rightHand = isCastSprite
      ? [drawX + dW * (134 / 144), drawY + dH * (18 / 144)]
      : [cx + 22, drawY + 22];

    // Circular wind & emerald energy behind Doom
    this._drawRadialGlow(ctx, cx, drawY + dH * 0.45, 76, 'rgba(34, 197, 94, 0.28)', 'rgba(15, 118, 110, 0.1)');
    this._drawWindParticles(ctx, cx, drawY + dH * 0.48, 220, 96, localT * 1.4);

    // Phase 3A: Orbiting worlds pulled in spiral by curved branching emerald bolts from gauntlets
    if (localT < mergeTime + 0.12) {
      const pull = Math.min(1, localT / mergeTime);
      const pullEase = pull * pull;
      for (let i = 0; i < this.worlds.length; i++) {
        const wd = this.worlds[i];
        const baseA = (i * Math.PI * 2) / this.worlds.length;
        const a = baseA + localT * (1.2 + pull * 3.4);
        const rx = (1 - pullEase) * (142 + (i % 2) * 28);
        const ry = (1 - pullEase) * 44;
        const px = cx + Math.cos(a) * rx;
        const py = coreY + Math.sin(a) * ry;
        const sz = Math.max(8, wd.size * (0.76 - pullEase * 0.56));

        const hand = px < cx ? leftHand : rightHand;
        if (i % 2 === 0 || pull > 0.45) {
          this._drawCurvedLightning(ctx, hand[0], hand[1], px, py, '#4ade80', localT * 6 + i * 1.7, 1, 1.4);
        }
        this._drawRadialGlow(ctx, px, py, sz * 0.72, `${wd.color}50`, 'rgba(0,0,0,0)');
        this._drawPlanetSprite(ctx, wd.id, px, py, sz, { ...wd, alpha: Math.max(0.25, 1 - pullEase * 0.55) });
      }
      this._drawRadialGlow(ctx, cx, coreY, 18 + pull * 36, 'rgba(236, 253, 245, 0.85)', 'rgba(34, 197, 94, 0.42)');
    }

    // Phase 3B: Battleworld forged above Doom with circular halo + expanding shockwaves!
    if (localT >= mergeTime - 0.15) {
      const forgeP = Math.min(1, (localT - (mergeTime - 0.15)) / 1.4);
      const diameter = 36 + Math.min(1, forgeP * 1.2) * 38; // caps cleanly at 74px (bottom=113, clear 43px above Doom!)
      this._drawBattleworld(ctx, cx, coreY, diameter, t, false);

      // Expanding circular shockwave rings
      if (localT - mergeTime >= 0 && localT - mergeTime < 1.8) {
        const ringT = (localT - mergeTime) / 1.8;
        this._drawShockRing(ctx, cx, coreY, 20 + ringT * 195, '#86efac', 3.0 * (1 - ringT * 0.6), (1 - ringT) * 0.85);
        this._drawShockRing(ctx, cx, coreY, 10 + ringT * 135, '#ecfdf5', 2.0 * (1 - ringT * 0.7), (1 - ringT) * 0.7);
      }

      // Twin massive curved emerald beams sustaining the forged world from Doom's gauntlets
      this._drawCurvedLightning(ctx, leftHand[0], leftHand[1], cx - 26, coreY + 12, '#4ade80', localT * 9 + 0.5, 2, 2.2);
      this._drawCurvedLightning(ctx, rightHand[0], rightHand[1], cx + 26, coreY + 12, '#4ade80', localT * 9 + 3.2, 2, 2.2);
    }

    // Draw intact Dr. Doom casting sprite (zero slicing!)
    if (castImg && castImg.naturalWidth > 0) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(castImg, drawX, drawY, Math.round(dW), Math.round(dH));
      ctx.restore();
    } else {
      drawDrDoomArt(ctx, cx, 248, 1.5, localT);
    }

    // Pulsing radial emerald energy flares right on both gauntlets
    const flareR = 13 + Math.sin(localT * 24) * 3.5;
    this._drawRadialGlow(ctx, leftHand[0], leftHand[1], flareR, 'rgba(236, 253, 245, 0.95)', 'rgba(34, 197, 94, 0.55)');
    this._drawRadialGlow(ctx, rightHand[0], rightHand[1], flareR, 'rgba(236, 253, 245, 0.95)', 'rgba(34, 197, 94, 0.55)');

    // Peak emerald-white fusion flash
    if (localT >= mergeTime - 0.08 && localT <= mergeTime + 0.55) {
      const f = Math.sin(((localT - (mergeTime - 0.08)) / 0.63) * Math.PI);
      ctx.fillStyle = `rgba(134, 239, 172, ${(f * 0.55).toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = `rgba(255, 255, 255, ${(f * 0.48).toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  _renderAct4(ctx, w, h, t) {
    const localT = t - 13.0;
    const cx = w * 0.5;
    const cy = 126;

    this._drawStarfield(ctx, w, h, t, -localT * 24, Math.sin(localT * 2) * 5, 'rgba(16, 185, 129, 0.24)');

    // Battleworld glowing strongly at center
    this._drawBattleworld(ctx, cx, cy, 82, t, false);

    // 8 circular swirling emerald portals pulling real fighter portraits into the arena
    let drawnThisFrame = 0;
    for (let i = 0; i < SUMMON_FIGHTERS.length; i++) {
      const sf = SUMMON_FIGHTERS[i];
      const spawnAt = i * 0.46;
      if (localT < spawnAt) continue;

      const age = localT - spawnAt;
      const pullP = Math.min(1, age / 1.45);
      const easeIn = pullP * pullP;
      const outerR = 178;
      const px = cx + Math.cos(sf.angle) * outerR * (1 - easeIn * 0.86);
      const py = cy + Math.sin(sf.angle) * (outerR * 0.46) * (1 - easeIn * 0.86);
      const portalR = (age < 0.25 ? (age / 0.25) : Math.max(0.25, 1 - pullP * 0.55)) * 26;

      // Energy tether from portal straight into Battleworld core
      ctx.save();
      ctx.strokeStyle = sf.color;
      ctx.globalAlpha = Math.max(0.15, (1 - pullP) * 0.7);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo((px + cx) * 0.5, (py + cy) * 0.5 - 12, cx, cy);
      ctx.stroke();
      ctx.restore();

      // Swirling radial emerald portal
      this._drawRadialGlow(ctx, px, py, portalR * 1.45, 'rgba(74, 222, 128, 0.5)', `${sf.color}30`);
      this._drawShockRing(ctx, px, py, portalR, sf.color, 2.0, Math.max(0.2, 1 - pullP * 0.5));

      const pImg = spriteLoader.getPortrait(sf.id);
      if (pImg && pImg.naturalWidth > 0 && portalR > 4) {
        drawnThisFrame += 1;
        ctx.save();
        ctx.globalAlpha = Math.min(1, age * 4) * Math.max(0.2, 1 - Math.max(0, pullP - 0.75) * 3.5);
        ctx.beginPath();
        ctx.arc(px, py, portalR - 2, 0, Math.PI * 2);
        ctx.clip();
        ctx.imageSmoothingEnabled = false;
        const size = (portalR - 1) * 2;
        ctx.drawImage(pImg, px - size * 0.5, py - size * 0.5, size, size);
        ctx.restore();
      }
    }
    if (drawnThisFrame > this.portraitsDrawn) {
      this.portraitsDrawn = drawnThisFrame;
    }
  }

  _renderAct5(ctx, w, h, t) {
    const localT = t - 17.5;
    const p = Math.min(1, localT / 3.5);
    const cx = w * 0.5;
    const cy = 116;

    this._drawStarfield(ctx, w, h, t, -localT * 6, 0, 'rgba(34, 197, 94, 0.25)');

    // Dramatic horizon Battleworld with Dr. Doom fortress silhouette
    this._drawBattleworld(ctx, cx, cy, 108 + p * 18, t, true);
    this._drawShockRing(ctx, cx, cy, 74 + Math.sin(localT * 2.4) * 5, '#4ade80', 1.4, 0.35);

    // Fade in epic title lockup
    const titleA = Math.min(1, localT / 1.1);
    ctx.save();
    ctx.globalAlpha = titleA;
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px "Arial Black", Impact, sans-serif';
    ctx.fillStyle = '#050810';
    ctx.fillText('MUGEN: BATTLEWORLD', cx + 2, 198);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('MUGEN: BATTLEWORLD', cx, 196);
    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = '#4ade80';
    ctx.fillText('A ARENA DOS MUNDOS COLIDIDOS', cx, 214);
    ctx.restore();
  }

  // -------------------- Cinema Letterbox & Auto-Wrapped Typewriter Subtitles --------------------

  _wrapLines(ctx, text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    return lines.slice(0, 2);
  }

  _drawCinemaChrome(ctx, w, h, t) {
    const actDef = this._getActDef(t);

    // Top letterbox bar (20px)
    ctx.fillStyle = '#020408';
    ctx.fillRect(0, 0, w, 20);
    ctx.fillStyle = 'rgba(34, 197, 94, 0.55)';
    ctx.fillRect(0, 20, w, 1);

    // Discreet act label on top-left
    ctx.textAlign = 'left';
    ctx.font = 'bold 7px monospace';
    ctx.fillStyle = '#4ade80';
    ctx.fillText(`ATO ${actDef.act}/5`, 12, 13);

    // Discreet skip hint on top-right
    if (Math.floor(t * 2.2) % 2 === 0 || t < 2.5) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText('ESPACO / ENTER / CLIQUE: PULAR', w - 12, 13);
    }

    // Bottom letterbox bar (244..288 = 44px tall for crisp 2-line centered narrative!)
    ctx.fillStyle = '#020408';
    ctx.fillRect(0, h - 44, w, 44);
    ctx.fillStyle = 'rgba(34, 197, 94, 0.65)';
    ctx.fillRect(0, h - 44, w, 1);

    // Typewriter wrapped subtitle text
    const visibleText = actDef.text.slice(0, this.lastSubtitleChar);
    ctx.font = 'bold 9px monospace';
    const lines = this._wrapLines(ctx, visibleText, w - 36);
    ctx.textAlign = 'center';
    const lineHeight = 13;
    const baseY = lines.length === 1 ? h - 19 : h - 25;
    lines.forEach((line, idx) => {
      ctx.fillStyle = '#000000';
      ctx.fillText(line, Math.round(w * 0.5) + 1, baseY + idx * lineHeight + 1);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(line, Math.round(w * 0.5), baseY + idx * lineHeight);
    });
  }

  render(ctx, w, h) {
    ctx.imageSmoothingEnabled = false;
    const t = this.elapsed;

    // Subtle camera shake during Act 1 climax & Act 3 fusion explosion
    let shakeAmp = 0;
    if (t >= 3.1 && t < 4.0) {
      shakeAmp = ((t - 3.1) / 0.9) * 4.5;
    } else if (t >= 10.5 && t <= 11.45) {
      const k = 1 - Math.abs(t - 10.72) / 0.72;
      shakeAmp = Math.max(0, k * 8.5);
    }
    const sx = shakeAmp > 0 ? Math.sin(t * 98) * shakeAmp : 0;
    const sy = shakeAmp > 0 ? Math.cos(t * 116) * shakeAmp * 0.7 : 0;

    ctx.save();
    if (sx !== 0 || sy !== 0) ctx.translate(sx, sy);

    if (t < 4.0) this._renderAct1(ctx, w, h, t);
    else if (t < 8.0) this._renderAct2(ctx, w, h, t);
    else if (t < 13.0) this._renderAct3(ctx, w, h, t);
    else if (t < 17.5) this._renderAct4(ctx, w, h, t);
    else this._renderAct5(ctx, w, h, t);

    ctx.restore();

    // Unshaken cinema letterbox & auto-wrapped subtitles
    this._drawCinemaChrome(ctx, w, h, t);

    if (this.fadingOut) {
      const a = Math.min(1, this.fadeTimer / 0.28);
      ctx.fillStyle = `rgba(2, 4, 10, ${a.toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }
}
