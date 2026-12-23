/**
 * MUGEN: BATTLEWORLD — Intro cinematográfica em três atos.
 * Dr. Doom é sempre desenhado a partir de um sprite completo, sem membros em camadas.
 */

import { ROSTER } from '../roster/index.js';
import { spriteLoader } from './spriteLoader.js';

const ACT_ONE_END = 2.1;
const ACT_TWO_END = 5.15;
const INTRO_DURATION = 8.6;
const DOOM_LINE = 'Eu sou Doom. Cada mundo se curvará à minha vontade. Que os campeões venham!';
const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const smoothStep = (value) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};

const PLANETS = [
  { id: 'volcanic', x: 0.1, y: 0.28, size: 34, color: '#f97316' },
  { id: 'ice', x: 0.88, y: 0.2, size: 30, color: '#38bdf8' },
  { id: 'earth', x: 0.18, y: 0.72, size: 33, color: '#22c55e' },
  { id: 'ringed', x: 0.76, y: 0.76, size: 38, color: '#f59e0b' },
  { id: 'crimson', x: 0.82, y: 0.13, size: 26, color: '#ef4444' },
  { id: 'desert', x: 0.39, y: 0.82, size: 28, color: '#eab308' },
  { id: 'namek_planet', x: 0.94, y: 0.54, size: 26, color: '#14b8a6' },
  { id: 'gamma_planet', x: 0.06, y: 0.52, size: 27, color: '#4ade80' },
  { id: 'void_planet', x: 0.62, y: 0.84, size: 31, color: '#a855f7' },
];

export class CutsceneEngine {
  constructor(audio) {
    this.audio = audio;
    this.duration = INTRO_DURATION;
    this.elapsed = 0;
    this.finished = false;
    this.fadingOut = false;
    this.fadeTimer = 0;
    this.lastDialogueChar = 0;
    this.currentAct = 0;
    this.portraitsDrawn = 0;
    this.sfxFlags = new Set();
    this.starsFar = Array.from({ length: 72 }, (_, i) => ({
      x: (i * 83 + 19) % 512,
      y: (i * 47 + 13) % 288,
      r: 0.55 + (i % 3) * 0.28,
      phase: i * 0.83,
    }));
    this.starsNear = Array.from({ length: 38 }, (_, i) => ({
      x: (i * 127 + 41) % 512,
      y: (i * 71 + 29) % 288,
      r: 0.9 + (i % 2) * 0.45,
      phase: i * 1.17,
    }));
  }

  start() {
    this.elapsed = 0;
    this.finished = false;
    this.fadingOut = false;
    this.fadeTimer = 0;
    this.lastDialogueChar = 0;
    this.currentAct = 1;
    this.portraitsDrawn = 0;
    this.sfxFlags.clear();
    if (this.audio) {
      this.audio.setMusicTrack('cutscene');
      this.audio.setCutsceneAct(1);
    }
  }

  skip() {
    if (this.finished || this.fadingOut) return;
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

  getDebugState() {
    return {
      elapsed: Number(this.elapsed.toFixed(2)),
      duration: this.duration,
      act: this.currentAct,
      finished: this.finished,
      fadingOut: this.fadingOut,
      subtitleCharsShown: this.lastDialogueChar,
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
    const safeDt = clamp(Number(dt) || 0, 0, 0.1);
    if (this.fadingOut) {
      this.fadeTimer += safeDt;
      if (this.fadeTimer >= 0.2) {
        this.finished = true;
        if (this.audio) this.audio.stopCutsceneAudio();
      }
      return;
    }

    this.elapsed = Math.min(this.duration, this.elapsed + safeDt);
    const t = this.elapsed;
    const act = t < ACT_ONE_END ? 1 : t < ACT_TWO_END ? 2 : 3;
    if (act !== this.currentAct) {
      this.currentAct = act;
      if (this.audio) this.audio.setCutsceneAct(act);
    }

    if (t >= 0.22) this._once('opening-rift', 'cutsceneRift');
    if (t >= 1.15) this._once('opening-thunder', 'thunder');
    if (t >= 2.15) this._once('doom-reveal', 'doomSurge');
    if (t >= 5.18) this._once('doom-cast', 'forgeCharge');
    if (t >= 5.52) this._once('portal-open', 'portalWarp');
    if (t >= 7.72) this._once('intro-finale', 'cutsceneFinale');

    const dialogueProgress = clamp((t - 2.38) / 2.52);
    const chars = Math.min(DOOM_LINE.length, Math.floor(dialogueProgress * DOOM_LINE.length));
    if (chars > this.lastDialogueChar) {
      if (this.audio && chars % 3 === 0 && DOOM_LINE[chars - 1] !== ' ') {
        this.audio.playSfx('typeBlip');
      }
      this.lastDialogueChar = chars;
    }

    if (this.elapsed >= this.duration) {
      this.fadingOut = true;
      this.fadeTimer = 0;
    }
  }

  _drawGlow(ctx, x, y, radius, inner, middle = null, outer = 'rgba(0,0,0,0)') {
    if (radius <= 0) return;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, inner);
    if (middle) gradient.addColorStop(0.52, middle);
    gradient.addColorStop(1, outer);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawStarfield(ctx, w, h, t, panX = 0, panY = 0) {
    const background = ctx.createLinearGradient(0, 0, 0, h);
    background.addColorStop(0, '#02040b');
    background.addColorStop(0.54, '#07151b');
    background.addColorStop(1, '#03060c');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);

    this._drawGlow(ctx, w * 0.47 + panX * 0.12, h * 0.42 + panY * 0.1, 150,
      'rgba(16, 185, 129, 0.15)', 'rgba(16, 185, 129, 0.045)');
    this._drawGlow(ctx, w * 0.2 - panX * 0.08, h * 0.3, 112,
      'rgba(168, 85, 247, 0.12)', 'rgba(88, 28, 135, 0.035)');

    for (const star of this.starsFar) {
      const x = ((star.x + panX * 0.14) % w + w) % w;
      const y = ((star.y + panY * 0.12) % h + h) % h;
      const alpha = 0.32 + 0.25 * Math.sin(t * 1.3 + star.phase);
      ctx.fillStyle = `rgba(148, 163, 184, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x, y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const star of this.starsNear) {
      const x = ((star.x + panX * 0.38) % w + w) % w;
      const y = ((star.y + panY * 0.3) % h + h) % h;
      const alpha = 0.48 + 0.4 * Math.sin(t * 2.5 + star.phase);
      ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x, y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawPlanet(ctx, id, cx, cy, size, tint, alpha = 1) {
    const image = spriteLoader.getPlanet(id);
    if (image && image.naturalWidth > 0 && image.naturalHeight > 0) {
      const scale = size / image.naturalHeight;
      const dw = Math.round(image.naturalWidth * scale);
      const dh = Math.round(image.naturalHeight * scale);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(image, Math.round(cx - dw / 2), Math.round(cy - dh / 2), dw, dh);
      ctx.restore();
      return;
    }
    this._drawGlow(ctx, cx, cy, size * 0.48, tint, `${tint}44`);
  }

  _drawPlanets(ctx, w, h, t, progress = 0) {
    const centerX = w * 0.5;
    const centerY = h * 0.46;
    PLANETS.forEach((planet, index) => {
      const orbit = t * (0.28 + (index % 3) * 0.08) + index * 0.73;
      const startX = planet.x * w + Math.cos(orbit) * 8;
      const startY = planet.y * h + Math.sin(orbit) * 6;
      const pull = progress * 0.18;
      const x = startX + (centerX - startX) * pull;
      const y = startY + (centerY - startY) * pull;
      const size = planet.size * (1 - progress * 0.12);
      this._drawGlow(ctx, x, y, size * 0.74, `${planet.color}30`, `${planet.color}10`);
      this._drawPlanet(ctx, planet.id, x, y, size, planet.color, 1 - progress * 0.12);
    });
  }

  _drawBalcony(ctx, w, h, reveal = 1) {
    if (reveal <= 0) return;
    const cx = w * 0.5;
    const baseY = h * 0.79;
    const rise = 22 * reveal;
    const halfWidth = w * 0.35 * reveal;
    ctx.save();
    ctx.globalAlpha = reveal;

    const stone = ctx.createLinearGradient(0, baseY - rise, 0, h);
    stone.addColorStop(0, '#536174');
    stone.addColorStop(0.3, '#202d3f');
    stone.addColorStop(1, '#080d18');
    ctx.fillStyle = stone;
    ctx.beginPath();
    ctx.moveTo(cx - halfWidth, baseY + 9);
    ctx.lineTo(cx - halfWidth * 0.86, baseY - rise);
    ctx.quadraticCurveTo(cx, baseY - rise - 9, cx + halfWidth * 0.86, baseY - rise);
    ctx.lineTo(cx + halfWidth, baseY + 9);
    ctx.lineTo(cx + halfWidth * 0.82, h + 8);
    ctx.lineTo(cx - halfWidth * 0.82, h + 8);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.68)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - halfWidth * 0.86, baseY - rise);
    ctx.quadraticCurveTo(cx, baseY - rise - 9, cx + halfWidth * 0.86, baseY - rise);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.48)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - halfWidth * 0.78, baseY - rise + 4);
    ctx.quadraticCurveTo(cx, baseY - rise - 3, cx + halfWidth * 0.78, baseY - rise + 4);
    ctx.stroke();

    for (let side = -1; side <= 1; side += 2) {
      const pillarX = cx + side * halfWidth * 0.7;
      ctx.fillStyle = 'rgba(5, 10, 20, 0.76)';
      ctx.beginPath();
      ctx.moveTo(pillarX - 11, baseY - rise + 10);
      ctx.lineTo(pillarX + 11, baseY - rise + 10);
      ctx.lineTo(pillarX + 17, h + 4);
      ctx.lineTo(pillarX - 17, h + 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _getDoomImage(cast = false) {
    const candidates = cast
      ? [
          spriteLoader.getCutsceneLayer('doom', 'cast'),
          spriteLoader.getCutscene('doom'),
          spriteLoader.getIdle('doom'),
          spriteLoader.getPortrait('doom'),
        ]
      : [
          spriteLoader.getCutscene('doom'),
          spriteLoader.getIdle('doom'),
          spriteLoader.getPortrait('doom'),
        ];
    return candidates.find((image) => image && image.naturalWidth > 0 && image.naturalHeight > 0) || null;
  }

  _drawDoom(ctx, w, h, t, cast = false, alpha = 1) {
    const image = this._getDoomImage(cast);
    if (!image || alpha <= 0) return 0;
    const maxHeight = h * 0.53;
    const maxWidth = w * 0.34;
    const scale = Math.min(maxHeight / image.naturalHeight, maxWidth / image.naturalWidth);
    const dw = Math.max(1, Math.round(image.naturalWidth * scale));
    const dh = Math.max(1, Math.round(image.naturalHeight * scale));
    const centerX = w * 0.5;
    const baseline = h * 0.79 - 22;
    const bob = Math.sin(t * 2.7) * 1.3;
    const breath = 1.0075 + Math.sin(t * 2.5) * 0.0075;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(centerX), Math.round(baseline + bob));
    ctx.scale(1, breath);
    ctx.drawImage(image, Math.round(-dw / 2), -dh, dw, dh);
    ctx.restore();
    return dh;
  }

  _drawOrbs(ctx, cx, cy, t) {
    for (let i = 0; i < 3; i++) {
      const angle = t * 1.15 + i * (Math.PI * 2 / 3);
      const x = cx + Math.cos(angle) * 44;
      const y = cy + Math.sin(angle) * 20;
      this._drawGlow(ctx, x, y, 8, 'rgba(236, 253, 245, 0.86)', 'rgba(34, 197, 94, 0.38)');
      ctx.fillStyle = '#bbf7d0';
      ctx.beginPath();
      ctx.arc(x, y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  _wrapText(ctx, text, maxWidth, maxLines = 3) {
    const lines = [];
    let line = '';
    for (const word of text.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth || !line) {
        line = candidate;
      } else {
        lines.push(line);
        line = word;
      }
    }
    if (line) lines.push(line);
    if (lines.length > maxLines) {
      lines.length = maxLines;
      lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[.,;:!?]?$/, '')}…`;
    }
    return lines;
  }

  _drawDialogue(ctx, w, h, t) {
    const reveal = clamp((t - 2.24) / 0.22);
    if (reveal <= 0) return;
    const panelW = Math.min(w - 26, 462);
    const panelH = 74;
    const panelX = (w - panelW) / 2;
    const panelY = h - panelH - 20;
    ctx.save();
    ctx.globalAlpha = reveal;

    const panelFill = ctx.createLinearGradient(0, panelY, 0, panelY + panelH);
    panelFill.addColorStop(0, 'rgba(11, 24, 31, 0.97)');
    panelFill.addColorStop(1, 'rgba(3, 8, 16, 0.98)');
    this._roundRect(ctx, panelX, panelY, panelW, panelH, 7);
    ctx.fillStyle = panelFill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.88)';
    ctx.stroke();
    ctx.lineWidth = 1;
    this._roundRect(ctx, panelX + 4, panelY + 4, panelW - 8, panelH - 8, 5);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.62)';
    ctx.stroke();

    const portrait = spriteLoader.getPortrait('doom');
    if (portrait && portrait.naturalWidth > 0 && portrait.naturalHeight > 0) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(portrait, panelX + 11, panelY + 12, 48, 48);
    } else {
      this._drawGlow(ctx, panelX + 35, panelY + 36, 18, 'rgba(74, 222, 128, 0.9)');
    }

    ctx.fillStyle = '#bbf7d0';
    ctx.textAlign = 'left';
    ctx.font = 'bold 9px monospace';
    ctx.fillText('DR. DOOM', panelX + 70, panelY + 18);
    ctx.font = '10px monospace';
    const visible = DOOM_LINE.slice(0, this.lastDialogueChar);
    const lines = this._wrapText(ctx, visible, panelW - 84, 3);
    ctx.fillStyle = '#f8fafc';
    lines.forEach((line, index) => ctx.fillText(line, panelX + 70, panelY + 34 + index * 12));
    ctx.restore();
  }

  _drawPortal(ctx, cx, cy, radius, t) {
    if (radius <= 1) return;
    this._drawGlow(ctx, cx, cy, radius * 1.28, 'rgba(74, 222, 128, 0.24)', 'rgba(20, 83, 45, 0.08)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.08);
    ctx.scale(1, 0.44);
    const core = ctx.createRadialGradient(0, 0, radius * 0.12, 0, 0, radius);
    core.addColorStop(0, 'rgba(5, 14, 16, 0.96)');
    core.addColorStop(0.58, 'rgba(9, 50, 37, 0.82)');
    core.addColorStop(0.88, 'rgba(74, 222, 128, 0.56)');
    core.addColorStop(1, 'rgba(236, 253, 245, 0.08)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = `rgba(187, 247, 208, ${0.42 + 0.18 * Math.sin(t * 7)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * (0.84 + 0.025 * Math.sin(t * 4)), radius * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawSummonedPortraits(ctx, w, h, localT) {
    let count = 0;
    const cx = w * 0.5;
    const cy = h * 0.36;
    ROSTER.forEach((fighter, index) => {
      const age = localT - 0.23 - index * 0.075;
      if (age < 0) return;
      const progress = smoothStep(age / 0.78);
      const angle = -Math.PI / 2 + index * (Math.PI * 2 / ROSTER.length);
      const orbitX = 119;
      const orbitY = 43;
      const x = cx + Math.cos(angle) * orbitX * progress;
      const y = cy + Math.sin(angle) * orbitY * progress;
      const size = 10 + progress * 22;
      const alpha = clamp(age / 0.12) * (1 - clamp((localT - 3.18) / 0.44) * 0.4);
      const portrait = spriteLoader.getPortrait(fighter.id);
      if (!portrait || portrait.naturalWidth <= 0 || portrait.naturalHeight <= 0) return;

      count += 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(5, 14, 20, 0.92)';
      ctx.beginPath();
      ctx.arc(x, y, size * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, size * 0.54, 0, Math.PI * 2);
      ctx.clip();
      ctx.imageSmoothingEnabled = false;
      const scale = Math.min(size / portrait.naturalWidth, size / portrait.naturalHeight);
      const dw = portrait.naturalWidth * scale;
      const dh = portrait.naturalHeight * scale;
      ctx.drawImage(portrait, x - dw / 2, y - dh / 2, dw, dh);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#bbf7d0';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(x, y, size * 0.57, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
    this.portraitsDrawn = Math.max(this.portraitsDrawn, count);
  }

  _drawTitle(ctx, w, h, t) {
    const reveal = smoothStep((t - 2.42) / 0.72);
    if (reveal <= 0) return;
    const cx = w * 0.5;
    const y = h * 0.78;
    ctx.save();
    ctx.globalAlpha = reveal;
    ctx.textAlign = 'center';
    ctx.font = 'bold 25px "Arial Black", Impact, sans-serif';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#07120e';
    ctx.strokeText('MUGEN: BATTLEWORLD', cx, y);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('MUGEN: BATTLEWORLD', cx, y);
    ctx.font = 'bold 8px monospace';
    ctx.fillStyle = '#86efac';
    ctx.fillText('OS MUNDOS COLIDEM. A LUTA COMEÇA.', cx, y + 15);
    ctx.restore();
  }

  _renderActOne(ctx, w, h, t) {
    const progress = smoothStep(t / ACT_ONE_END);
    this._drawStarfield(ctx, w, h, t, -t * 12, Math.sin(t * 1.1) * 5);
    const zoom = 1 + progress * 0.045;
    ctx.save();
    ctx.translate(w * 0.5, h * 0.46);
    ctx.scale(zoom, zoom);
    ctx.translate(-w * 0.5, -h * 0.46);
    this._drawPlanets(ctx, w, h, t, progress);
    ctx.restore();

    const flash = Math.max(
      Math.exp(-Math.pow((t - 0.82) / 0.16, 2)) * 0.68,
      Math.exp(-Math.pow((t - 1.63) / 0.13, 2)) * 0.52,
    );
    if (flash > 0.01) {
      this._drawGlow(ctx, w * (0.34 + 0.3 * Math.sin(t)), h * 0.42, 105 * flash,
        `rgba(236, 253, 245, ${flash.toFixed(3)})`, `rgba(74, 222, 128, ${(flash * 0.4).toFixed(3)})`);
    }

    this._drawGlow(ctx, w * 0.5, h * 0.79, 132, 'rgba(74, 222, 128, 0.17)', 'rgba(15, 23, 42, 0.02)');
    this._drawBalcony(ctx, w, h, smoothStep((t - 0.85) / 0.8));
  }

  _renderActTwo(ctx, w, h, t) {
    const localT = t - ACT_ONE_END;
    this._drawStarfield(ctx, w, h, t, localT * 4, -localT * 2);
    this._drawPlanets(ctx, w, h, t, 0.76);
    this._drawGlow(ctx, w * 0.5, h * 0.77, 116,
      'rgba(34, 197, 94, 0.22)', 'rgba(6, 78, 59, 0.07)');
    this._drawBalcony(ctx, w, h, 1);

    const doomHeight = h * 0.53;
    const auraY = h * 0.79 - 22 - doomHeight * 0.57;
    const auraPulse = 0.88 + 0.12 * Math.sin(t * 2.1);
    this._drawGlow(ctx, w * 0.5, auraY, 78 * auraPulse,
      'rgba(74, 222, 128, 0.28)', 'rgba(16, 185, 129, 0.1)');
    this._drawOrbs(ctx, w * 0.5, auraY + 3, t);
    this._drawDoom(ctx, w, h, t, false);
    this._drawDialogue(ctx, w, h, t);
  }

  _renderActThree(ctx, w, h, t) {
    const localT = t - ACT_TWO_END;
    this._drawStarfield(ctx, w, h, t, -localT * 9, Math.sin(localT * 2) * 4);
    this._drawPlanets(ctx, w, h, t, 0.9);
    this._drawBalcony(ctx, w, h, 1);

    const cx = w * 0.5;
    const portalY = h * 0.34;
    const portalProgress = smoothStep((localT - 0.12) / 0.58);
    const portalRadius = 12 + portalProgress * 126;
    this._drawPortal(ctx, cx, portalY, portalRadius, t);

    const change = clamp(localT / 0.3);
    const flash = Math.exp(-Math.pow((localT - 0.18) / 0.13, 2));
    if (change < 1) this._drawDoom(ctx, w, h, t, false, 1 - change);
    this._drawDoom(ctx, w, h, t, true, change);
    this._drawGlow(ctx, cx, h * 0.46, 85 * flash,
      `rgba(236, 253, 245, ${(flash * 0.88).toFixed(3)})`,
      `rgba(34, 197, 94, ${(flash * 0.42).toFixed(3)})`);

    this._drawSummonedPortraits(ctx, w, h, localT);
    this._drawTitle(ctx, w, h, localT);
    const finale = smoothStep((localT - 2.45) / 0.58);
    if (finale > 0) {
      this._drawGlow(ctx, cx, h * 0.48, 220 * finale,
        `rgba(255, 255, 255, ${(finale * 0.3).toFixed(3)})`,
        `rgba(236, 253, 245, ${(finale * 0.12).toFixed(3)})`);
    }
  }

  _drawCinemaChrome(ctx, w, h, t) {
    let reveal = smoothStep(t / 0.42);
    if (t > this.duration - 0.48) reveal *= clamp((this.duration - t) / 0.48);
    if (this.fadingOut) reveal *= 1 - clamp(this.fadeTimer / 0.2);
    const barHeight = Math.round(15 * reveal);
    if (barHeight <= 0) return;

    ctx.fillStyle = 'rgba(2, 4, 9, 0.96)';
    ctx.fillRect(0, 0, w, barHeight);
    ctx.fillRect(0, h - barHeight, w, barHeight);
    ctx.fillStyle = `rgba(74, 222, 128, ${(0.52 * reveal).toFixed(2)})`;
    ctx.fillRect(0, barHeight - 1, w, 1);
    ctx.fillRect(0, h - barHeight, w, 1);

    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#d1fae5';
    ctx.fillText('PULAR [ESPAÇO / ENTER / ESC] • CLIQUE', w - 72, Math.max(10, barHeight - 4));
  }

  render(ctx, w, h) {
    ctx.imageSmoothingEnabled = false;
    const t = this.elapsed;
    let shake = 0;
    if (t >= 1.62 && t <= 1.92) {
      shake = (1 - Math.abs(t - 1.77) / 0.15) * 2.2;
    } else if (t >= ACT_TWO_END + 0.12 && t <= ACT_TWO_END + 0.48) {
      shake = (1 - (t - ACT_TWO_END - 0.12) / 0.36) * 3.1;
    }

    ctx.save();
    if (shake > 0) ctx.translate(Math.sin(t * 104) * shake, Math.cos(t * 127) * shake * 0.65);
    if (t < ACT_ONE_END) this._renderActOne(ctx, w, h, t);
    else if (t < ACT_TWO_END) this._renderActTwo(ctx, w, h, t);
    else this._renderActThree(ctx, w, h, t);
    ctx.restore();

    this._drawCinemaChrome(ctx, w, h, t);
    if (this.fadingOut) {
      const alpha = clamp(this.fadeTimer / 0.2);
      ctx.fillStyle = `rgba(2, 4, 10, ${alpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }
}
