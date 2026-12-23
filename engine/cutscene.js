/**
 * MUGEN: BATTLEWORLD — Cutscene de Abertura em Pixel Art 16-bit (`512×288`)
 * Duração: ~13.5 segundos (pulável com Espaço, Enter, ESC ou A/Start)
 */

import { drawDrDoomArt } from './charArt.js';
import { spriteLoader } from './spriteLoader.js';

export class CutsceneEngine {
  constructor(audio) {
    this.audio = audio;
    this.duration = 13.5;
    this.elapsed = 0;
    this.finished = false;
    this.fadingOut = false;
    this.fadeTimer = 0;
    this.riftSfxPlayed = false;
    this.doomSfxPlayed = false;
    this.thunderPlayed = false;

    this.stars = Array.from({ length: 78 }, (_, i) => ({
      x: (i * 79) % 512,
      y: (i * 47) % 288,
      s: i % 6 === 0 ? 2 : 1,
      phase: i * 0.7,
    }));

    this.worlds = [
      { id: 'volcanic', sx: 58, sy: 68, size: 42, trailColor: '#f97316', color: '#f97316', light: '#fdba74', dark: '#9a3412' },
      { id: 'ice', sx: 452, sy: 72, size: 40, trailColor: '#38bdf8', color: '#38bdf8', light: '#bae6fd', dark: '#0369a1' },
      { id: 'earth', sx: 84, sy: 196, size: 40, trailColor: '#22c55e', color: '#22c55e', light: '#86efac', dark: '#14532d' },
      { id: 'void_planet', sx: 432, sy: 198, size: 42, trailColor: '#a855f7', color: '#a855f7', light: '#e9d5ff', dark: '#581c87' },
      { id: 'ringed', sx: 178, sy: 44, size: 46, trailColor: '#f59e0b', color: '#d97706', light: '#fcd34d', dark: '#78350f' },
      { id: 'crimson', sx: 338, sy: 48, size: 36, trailColor: '#ef4444', color: '#dc2626', light: '#fca5a5', dark: '#7f1d1d' },
      { id: 'desert', sx: 170, sy: 230, size: 36, trailColor: '#eab308', color: '#ca8a04', light: '#fde047', dark: '#713f12' },
      { id: 'namek_planet', sx: 344, sy: 226, size: 36, trailColor: '#14b8a6', color: '#0d9488', light: '#5eead4', dark: '#115e59' },
      { id: 'gamma_planet', sx: 256, sy: 34, size: 34, trailColor: '#4ade80', color: '#16a34a', light: '#bef264', dark: '#052e16' },
    ];
  }

  start() {
    this.elapsed = 0;
    this.finished = false;
    this.fadingOut = false;
    this.fadeTimer = 0;
    this.riftSfxPlayed = false;
    this.doomSfxPlayed = false;
    this.thunderPlayed = false;
    if (this.audio) this.audio.setMusicTrack('menu');
  }

  skip() {
    if (this.finished || this.fadingOut) return;
    this.fadingOut = true;
    this.fadeTimer = 0;
    if (this.audio) this.audio.playSfx('menuConfirm');
  }

  isFinished() {
    return this.finished;
  }

  getDebugState() {
    return {
      elapsed: Number(this.elapsed.toFixed(2)),
      finished: this.finished,
      fadingOut: this.fadingOut,
      scene: this.elapsed < 4.5 ? 1 : this.elapsed < 9.5 ? 2 : 3,
      doomPose: this.elapsed < 4.5 ? 'none' : this.elapsed < 5.95 ? 'idle' : this.elapsed < 9.5 ? 'cast' : 'none',
    };
  }

  update(dt) {
    if (this.finished) return;
    const safeDt = Math.min(0.1, Math.max(0, Number(dt) || 0));
    if (this.fadingOut) {
      this.fadeTimer += safeDt;
      if (this.fadeTimer >= 0.32) this.finished = true;
      return;
    }

    this.elapsed += safeDt;
    if (!this.riftSfxPlayed && this.elapsed >= 0.45) {
      this.riftSfxPlayed = true;
      if (this.audio) this.audio.playSfx('cutsceneRift');
    }
    if (!this.thunderPlayed && this.elapsed >= 4.5) {
      this.thunderPlayed = true;
      if (this.audio) this.audio.playSfx('thunder');
    }
    if (!this.doomSfxPlayed && this.elapsed >= 5.1) {
      this.doomSfxPlayed = true;
      if (this.audio) this.audio.playSfx('doomSurge');
    }

    if (this.elapsed >= this.duration) {
      this.fadingOut = true;
      this.fadeTimer = 0;
    }
  }

  _drawStars(ctx, w, h, t) {
    ctx.fillStyle = '#04060c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0c161f';
    ctx.fillRect(88, 48, w - 176, h - 96);
    ctx.fillStyle = '#102424';
    ctx.fillRect(156, 78, w - 312, h - 156);

    for (const st of this.stars) {
      const on = Math.sin(t * 2.6 + st.phase) > -0.3;
      if (!on) continue;
      ctx.fillStyle = st.s === 2 ? '#e2e8f0' : '#64748b';
      ctx.fillRect(st.x, st.y, st.s, st.s);
    }
  }

  _drawPixelPlanet(ctx, cx, cy, r, dark, base, light) {
    const x = Math.round(cx);
    const y = Math.round(cy);
    const rad = Math.round(r);
    ctx.fillStyle = dark;
    ctx.fillRect(x - rad, y - Math.round(rad * 0.7), rad * 2, Math.round(rad * 1.4));
    ctx.fillRect(x - Math.round(rad * 0.7), y - rad, Math.round(rad * 1.4), rad * 2);
    ctx.fillStyle = base;
    ctx.fillRect(x - Math.round(rad * 0.85), y - Math.round(rad * 0.6), Math.round(rad * 1.55), Math.round(rad * 1.1));
    ctx.fillRect(x - Math.round(rad * 0.6), y - Math.round(rad * 0.85), Math.round(rad * 1.1), Math.round(rad * 1.55));
    ctx.fillStyle = light;
    ctx.fillRect(x - Math.round(rad * 0.55), y - Math.round(rad * 0.65), Math.round(rad * 0.65), Math.round(rad * 0.45));
  }

  _drawPlanetSprite(ctx, id, cx, cy, targetH, opts = {}) {
    const img = spriteLoader.getPlanet(id);
    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
      const ratio = img.naturalWidth / img.naturalHeight;
      const dh = Math.max(4, Math.round(targetH));
      const dw = Math.max(4, Math.round(dh * ratio));
      const dx = Math.round(cx - dw * 0.5);
      const dy = Math.round(cy - dh * 0.5);
      const prevAlpha = ctx.globalAlpha;
      if (typeof opts.alpha === 'number') ctx.globalAlpha = opts.alpha;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.globalAlpha = prevAlpha;
      return true;
    }
    this._drawPixelPlanet(
      ctx,
      cx,
      cy,
      targetH * 0.48,
      opts.dark || '#0f172a',
      opts.color || '#334155',
      opts.light || '#94a3b8'
    );
    return false;
  }

  _drawCollisionTrail(ctx, sx, sy, x, y, color, t) {
    const steps = 6;
    for (let i = 1; i <= steps; i++) {
      const k = i / (steps + 1);
      const px = Math.round(x + (sx - x) * k * 0.45);
      const py = Math.round(y + (sy - y) * k * 0.45);
      const s = Math.max(1, 5 - Math.floor(i * 0.7));
      ctx.fillStyle = i <= 2 ? '#ffffff' : color;
      ctx.globalAlpha = Math.max(0.18, 0.75 - i * 0.1);
      ctx.fillRect(px - Math.floor(s * 0.5), py - Math.floor(s * 0.5), s, s);
      if (i % 2 === 0) {
        const jx = Math.round(Math.sin(t * 22 + i * 3.1 + sx) * 4);
        const jy = Math.round(Math.cos(t * 19 + i * 2.7 + sy) * 4);
        ctx.fillStyle = color;
        ctx.fillRect(px + jx, py + jy, 2, 2);
      }
    }
    ctx.globalAlpha = 1;
  }

  _drawPixelRift(ctx, cx, cy, len, slope, col) {
    const x0 = Math.round(cx - len * 0.5);
    for (let i = 0; i < 10; i++) {
      const k = i / 10;
      const px = Math.round(x0 + k * len);
      const py = Math.round(cy + (i % 2 === 0 ? -2 : 2) + k * slope);
      ctx.fillStyle = col;
      ctx.fillRect(px, py - 2, Math.ceil(len / 10) + 1, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px + 1, py, Math.ceil(len / 10) - 1, 1);
    }
  }

  _drawPixelLightning(ctx, x1, y1, x2, y2, col, seed) {
    const segs = 8;
    for (let i = 0; i < segs; i++) {
      const t = i / segs;
      const px = Math.round(x1 + (x2 - x1) * t + Math.sin(seed * 17 + i * 5) * 9);
      const py = Math.round(y1 + (y2 - y1) * t);
      ctx.fillStyle = col;
      ctx.fillRect(px - 2, py - 2, 5, 5);
      ctx.fillStyle = '#ecfdf5';
      ctx.fillRect(px, py, 2, 2);
    }
  }

  _drawShockSparks(ctx, cx, cy, count, radius, t, color) {
    for (let i = 0; i < count; i++) {
      const a = t * 4.5 + (i * Math.PI * 2) / count;
      const r = radius + ((i * 7) % 14);
      const fx = Math.round(cx + Math.cos(a) * r);
      const fy = Math.round(cy + Math.sin(a) * r * 0.65);
      ctx.fillStyle = i % 3 === 0 ? '#ecfdf5' : color;
      ctx.fillRect(fx - 1, fy - 1, 3, 3);
    }
  }

  _drawBattleworld(ctx, cx, cy, targetSize, t) {
    const x = Math.round(cx);
    const y = Math.round(cy);
    const rad = Math.round(targetSize * 0.5);

    // Subtle stepped emerald aura behind fused planet
    ctx.fillStyle = 'rgba(34, 197, 94, 0.16)';
    ctx.fillRect(x - rad - 10, y - Math.round(rad * 0.72), (rad + 10) * 2, Math.round(rad * 1.44));
    ctx.fillStyle = 'rgba(74, 222, 128, 0.22)';
    ctx.fillRect(x - rad - 5, y - Math.round(rad * 0.55), (rad + 5) * 2, Math.round(rad * 1.1));

    // Orbiting emerald energy ring behind
    ctx.fillStyle = '#15803d';
    ctx.fillRect(x - Math.round(rad * 1.42), y - 2, Math.round(rad * 2.84), 4);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(x - Math.round(rad * 1.32), y - 1, Math.round(rad * 2.64), 2);

    this._drawPlanetSprite(ctx, 'battleworld_core', x, y, targetSize, {
      dark: '#0f172a',
      color: '#1e293b',
      light: '#475569',
    });

    // Orbiting pixel fragments
    for (let i = 0; i < 8; i++) {
      const a = t * 1.35 + (i * Math.PI * 2) / 8;
      const fx = Math.round(x + Math.cos(a) * rad * 1.36);
      const fy = Math.round(y + Math.sin(a) * rad * 0.34);
      ctx.fillStyle = i % 2 === 0 ? '#64748b' : i % 3 === 0 ? '#86efac' : '#22c55e';
      ctx.fillRect(fx - 2, fy - 2, 4, 4);
    }
  }

  _drawBillowingCape(ctx, capeImg, dx, dy, dw, dh, localT, intensity = 1) {
    if (!capeImg || !capeImg.naturalWidth || !capeImg.naturalHeight) return;
    const strips = 10;
    const sw = capeImg.naturalWidth / strips;
    const segW = dw / strips;
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < strips; i++) {
      // Travelling cosmic wind wave: stronger on outer far-left cloak wing, pinned near shoulders
      const edgeWeight = Math.max(0.2, 1 - (i / strips) * 0.72);
      const waveX = Math.round(Math.sin(localT * (8.5 + intensity * 2.5) - i * 0.62) * (2.6 + intensity * 2.0) * edgeWeight);
      const waveY = Math.round(Math.cos(localT * 6.8 - i * 0.5) * (1.8 + intensity * 1.4) * edgeWeight);
      const sx = Math.floor(i * sw);
      const sWidth = Math.max(1, Math.ceil((i + 1) * sw) - sx);
      const stripDx = Math.round(dx + i * segW + waveX);
      const stripDw = Math.max(1, Math.ceil(segW) + 1); // 1px overlap guarantees zero vertical seams
      ctx.drawImage(capeImg, sx, 0, sWidth, capeImg.naturalHeight, stripDx, Math.round(dy + waveY), stripDw, dh);
    }
  }

  _drawInwardEnergyMotes(ctx, cx, coreY, localT, count = 14) {
    for (let i = 0; i < count; i++) {
      const cycle = ((localT * 1.4 + i / count) % 1);
      const a = (i * Math.PI * 2) / count + localT * 1.3;
      const dist = (1 - cycle) * 95 + 14;
      const px = Math.round(cx + Math.cos(a) * dist);
      const py = Math.round(coreY + 26 + Math.sin(a) * dist * 0.55 - cycle * 26);
      const sz = cycle > 0.7 ? 2 : 3;
      ctx.fillStyle = i % 3 === 0 ? '#ecfdf5' : i % 2 === 0 ? '#4ade80' : '#22c55e';
      ctx.fillRect(px, py, sz, sz);
    }
  }

  _drawDoomCutsceneSprite(ctx, cx, baseY, localT, coreY) {
    const capeImg = spriteLoader.getCutsceneLayer('doom', 'cape');
    const bodyImg = spriteLoader.getCutsceneLayer('doom', 'body');
    const headImg = spriteLoader.getCutsceneLayer('doom', 'head');
    const castImg = spriteLoader.getCutsceneLayer('doom', 'cast');
    const fallbackImg = spriteLoader.getCutscene('doom');

    if (!capeImg && !bodyImg && !castImg && (!fallbackImg || !fallbackImg.naturalWidth)) {
      drawDrDoomArt(ctx, cx, baseY, 2.15, localT);
      return { leftHand: [cx - 32, baseY - 112], rightHand: [cx + 32, baseY - 112] };
    }

    // 1. Dramatic entrance (0..0.85s): Doom rises from emerald cosmic mist
    const enterP = Math.min(1, localT / 0.85);
    const enterEase = 1 - (1 - enterP) * (1 - enterP);
    const enterScale = 0.74 + enterEase * 0.26;
    const enterY = Math.round((1 - enterEase) * 24);
    const alpha = Math.min(1, enterP * 1.35);

    const isCasting = localT >= 1.45;
    const castBlend = isCasting ? Math.min(1, (localT - 1.45) / 0.28) : 0;
    const bob = Math.sin(localT * 3.1) * 3.5;
    const breath = Math.sin(localT * 3.8);
    const effortSway = isCasting ? Math.sin(localT * 9.5) * 2.2 : 0;

    // Reference size matching cleaned cutscene.png (96x144)
    const refH = 148 * enterScale;
    const refW = Math.round(refH * (96 / 144));
    const baseDrawX = Math.round(cx - refW * 0.5 + effortSway);
    const baseDrawY = Math.round(baseY + enterY + bob - refH);

    // Emerald cosmic fog / arcane aura pulsing behind Dr. Doom
    const auraPulse = (isCasting ? 0.42 : 0.26) + Math.sin(localT * 8.5) * 0.1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = `rgba(21, 128, 61, ${auraPulse.toFixed(2)})`;
    ctx.fillRect(baseDrawX - 18, baseDrawY + 10, refW + 36, Math.round(refH) - 10);
    ctx.fillStyle = `rgba(74, 222, 128, ${(auraPulse * 0.5).toFixed(2)})`;
    ctx.fillRect(baseDrawX - 6, baseDrawY + 20, refW + 12, Math.round(refH) - 24);

    // Wave-sheared billowing cape (ALWAYS moving continuously in cosmic wind!)
    const windPower = isCasting ? 1.85 : 1.0;
    if (capeImg && capeImg.naturalWidth > 0) {
      // Align cape behind both idle and cast poses
      const capeX = isCasting ? baseDrawX - 14 : baseDrawX;
      this._drawBillowingCape(ctx, capeImg, capeX, baseDrawY, refW, Math.round(refH), localT, windPower);
    }

    let leftHand = [cx - 26, baseDrawY + Math.round(refH * 0.34)];
    let rightHand = [cx + 26, baseDrawY + Math.round(refH * 0.34)];

    if (isCasting && castImg && castImg.naturalWidth > 0) {
      // Conjuration Pose (arms raised wide, effort lean + gauntlet emerald energy cores!)
      const cRatio = castImg.naturalWidth / castImg.naturalHeight;
      const cH = Math.round(152 * enterScale * (1 + breath * 0.02));
      const cW = Math.round(cH * cRatio);
      const cxDraw = Math.round(cx - cW * 0.5 + effortSway);
      const cyDraw = Math.round(baseY + enterY + bob - cH + Math.sin(localT * 14) * 1.2);

      // Brief energy burst flash on idle -> cast transition
      if (castBlend < 0.7) {
        const ringR = Math.round(24 + castBlend * 68);
        ctx.fillStyle = `rgba(134, 239, 172, ${(0.55 * (1 - castBlend)).toFixed(2)})`;
        ctx.fillRect(cx - ringR, cyDraw + 20, ringR * 2, 10);
      }

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(castImg, cxDraw, cyDraw, cW, cH);

      // Exact gauntlet palm coordinates matched to 128x148 cast pose (16, 30) and (110, 30)
      const lx = Math.round(cxDraw + (16 / 128) * cW);
      const rx = Math.round(cxDraw + (110 / 128) * cW);
      const hy = Math.round(cyDraw + (30 / 148) * cH);
      leftHand = [lx, hy];
      rightHand = [rx, hy];

      // Pulsing emerald energy flares on both raised gauntlets
      const orbR = 7 + Math.round(Math.sin(localT * 24) * 2.5);
      for (const [hx, py] of [leftHand, rightHand]) {
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(hx - orbR, py - orbR, orbR * 2, orbR * 2);
        ctx.fillStyle = '#86efac';
        ctx.fillRect(hx - Math.floor(orbR * 0.6), py - Math.floor(orbR * 0.6), Math.max(4, Math.floor(orbR * 1.2)), Math.max(4, Math.floor(orbR * 1.2)));
        ctx.fillStyle = '#ecfdf5';
        ctx.fillRect(hx - 2, py - 2, 4, 4);
      }

      // Bright pulsing eyes glowing inside mask
      const eyeX = Math.round(cxDraw + (62 / 128) * cW);
      const eyeY = Math.round(cyDraw + (13 / 148) * cH);
      ctx.fillStyle = Math.floor(localT * 10) % 2 === 0 ? '#ecfdf5' : '#4ade80';
      ctx.fillRect(eyeX, eyeY, 3, 2);
      ctx.fillRect(eyeX + 5, eyeY, 3, 2);
    } else if (bodyImg && headImg && bodyImg.naturalWidth > 0 && headImg.naturalWidth > 0) {
      // Idle Entrance Pose: breathing torso + head follow-through + igniting emerald eyes!
      const bodyBob = Math.round(breath * 2.2);
      const headLag = Math.sin((localT - 0.16) * 3.8);
      const headOffY = Math.round(headLag * 2.8);
      const headOffX = Math.round(Math.sin(localT * 2.4) * 1.6);

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(bodyImg, baseDrawX, baseDrawY + bodyBob, refW, Math.round(refH));
      ctx.drawImage(headImg, baseDrawX + headOffX, baseDrawY + headOffY, refW, Math.round(refH));

      // Igniting emerald eyes before casting begins
      const eyeGlow = Math.min(1, localT / 1.1);
      ctx.fillStyle = eyeGlow > 0.7 ? '#ecfdf5' : '#4ade80';
      ctx.globalAlpha = alpha * eyeGlow;
      ctx.fillRect(baseDrawX + Math.round(refW * 0.71) + headOffX, baseDrawY + Math.round(refH * 0.088) + headOffY, 2, 1);
      ctx.fillRect(baseDrawX + Math.round(refW * 0.75) + headOffX, baseDrawY + Math.round(refH * 0.088) + headOffY, 2, 1);
      ctx.globalAlpha = alpha;
    } else if (fallbackImg) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(fallbackImg, baseDrawX, baseDrawY, refW, Math.round(refH));
    }

    // Stream inward energy sparks from Doom into Battleworld core
    this._drawInwardEnergyMotes(ctx, cx, coreY, localT, isCasting ? 16 : 9);

    ctx.restore();
    return { leftHand, rightHand };
  }

  _drawSubtitle(ctx, w, h, t) {
    let text = '';
    if (t >= 0.4 && t < 3.0) text = 'Os mundos colidiram.';
    else if (t >= 3.0 && t < 6.0) text = 'Das ruínas, Doom forjou o Battleworld.';
    else if (t >= 6.0 && t < 13.4) text = 'Os maiores guerreiros lutarão... Apenas um universo sobreviverá.';
    if (!text) return;

    ctx.fillStyle = 'rgba(2, 6, 12, 0.86)';
    ctx.fillRect(0, h - 42, w, 28);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(0, h - 42, w, 1);
    ctx.textAlign = 'center';
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(text, Math.round(w * 0.5), h - 25);
  }

  render(ctx, w, h) {
    ctx.imageSmoothingEnabled = false;
    const t = this.elapsed;
    const cx = Math.round(w * 0.5);

    // Deterministic integer pixel camera shake during collision & fusion peaks
    let shakeAmp = 0;
    if (t < 4.5) {
      const p = t / 4.5;
      if (p > 0.55) shakeAmp = Math.round((p - 0.55) * 10);
    } else if (t >= 4.5 && t < 9.5) {
      const localT = t - 4.5;
      if (localT >= 1.85 && localT <= 2.75) {
        const k = 1 - Math.abs(localT - 2.2) / 0.55;
        shakeAmp = Math.max(0, Math.round(k * 7));
      }
    }
    const shakeX = shakeAmp > 0 ? Math.round(Math.sin(t * 95) * shakeAmp) : 0;
    const shakeY = shakeAmp > 0 ? Math.round(Math.cos(t * 112) * shakeAmp * 0.7) : 0;

    ctx.save();
    if (shakeX !== 0 || shakeY !== 0) ctx.translate(shakeX, shakeY);

    this._drawStars(ctx, w, h, t);

    let emeraldFlash = 0;

    if (t < 4.5) {
      const p = Math.min(1, t / 4.5);
      const ease = p * p * (3 - 2 * p);
      this._drawPixelRift(ctx, 84, 56, 84 + ease * 40, -18, '#f97316');
      this._drawPixelRift(ctx, 428, 64, 88 + ease * 40, 16, '#38bdf8');
      this._drawPixelRift(ctx, 104, 208, 76 + ease * 36, 12, '#22c55e');
      this._drawPixelRift(ctx, 412, 204, 80 + ease * 36, -14, '#a855f7');

      for (const wd of this.worlds) {
        const x = wd.sx + (cx - wd.sx) * ease * 0.9;
        const y = wd.sy + (130 - wd.sy) * ease * 0.9;
        this._drawCollisionTrail(ctx, wd.sx, wd.sy, x, y, wd.trailColor, t);
        this._drawPlanetSprite(ctx, wd.id, x, y, wd.size * (1 - ease * 0.22), wd);
      }

      if (p > 0.45) {
        this._drawShockSparks(ctx, cx, 130, 12, 26 + (1 - p) * 44, t, '#22c55e');
        this._drawShockSparks(ctx, cx, 130, 8, 14 + (1 - p) * 28, -t * 1.4, '#f97316');
      }

      if (p > 0.74) {
        const a = Math.sin(((p - 0.74) / 0.26) * Math.PI) * 0.85;
        ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
        ctx.fillRect(-12, -12, w + 24, h + 24);
      }
    } else if (t < 9.5) {
      const localT = t - 4.5;
      const coreY = 80;

      // Phase 2A: Planets spiral inward pulled by Doom's gauntlets
      if (localT < 2.25) {
        const pull = Math.min(1, localT / 2.2);
        const pullEase = pull * pull;
        for (let i = 0; i < this.worlds.length; i++) {
          const wd = this.worlds[i];
          const baseA = (i * Math.PI * 2) / this.worlds.length;
          const a = baseA + localT * (1.5 + pull * 2.2);
          const dist = (1 - pullEase) * (102 + (i % 2) * 22);
          const px = cx + Math.cos(a) * dist;
          const py = coreY + Math.sin(a) * dist * 0.42;
          const sz = Math.max(8, wd.size * (0.72 - pullEase * 0.52));
          this._drawPixelLightning(ctx, i % 2 === 0 ? cx - 44 : cx + 44, 122, px, py, '#22c55e', localT + i);
          this._drawPlanetSprite(ctx, wd.id, px, py, sz, {
            ...wd,
            alpha: Math.max(0.2, 1 - pullEase * 0.65),
          });
        }
        this._drawShockSparks(ctx, cx, coreY, 10, 12 + (1 - pullEase) * 40, t, '#4ade80');
      }

      // Phase 2B: Fused Battleworld core emerges with pulsing emerald power
      if (localT >= 1.95) {
        const emerge = Math.min(1, (localT - 1.95) / 3.05);
        const coreSize = 38 + emerge * 40;
        this._drawBattleworld(ctx, cx, coreY, coreSize, t);
      }

      // Peak emerald fusion flash
      if (localT >= 1.95 && localT <= 2.65) {
        const f = Math.sin(((localT - 1.95) / 0.7) * Math.PI);
        emeraldFlash = f * 0.85;
      }

      const hands = this._drawDoomCutsceneSprite(ctx, cx, 250, localT, coreY);
      this._drawPixelLightning(ctx, hands.leftHand[0], hands.leftHand[1], cx - 18, coreY + 4, '#22c55e', localT);
      this._drawPixelLightning(ctx, hands.rightHand[0], hands.rightHand[1], cx + 18, coreY + 4, '#22c55e', localT + 1.8);
    } else {
      const localT = t - 9.5;
      this._drawBattleworld(ctx, cx, 102, 86 + localT * 4, t);
      this._drawShockSparks(ctx, cx, 102, 10, 62 + Math.sin(localT * 2.5) * 4, t * 0.45, '#4ade80');
      ctx.textAlign = 'center';
      ctx.font = 'bold 24px monospace';
      ctx.fillStyle = '#050810';
      ctx.fillText('MUGEN: BATTLEWORLD', cx + 2, 198);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText('MUGEN: BATTLEWORLD', cx, 196);
      ctx.font = 'bold 9px monospace';
      ctx.fillStyle = '#4ade80';
      ctx.fillText('A ARENA DOS MUNDOS COLIDIDOS', cx, 214);
    }

    if (emeraldFlash > 0.02) {
      ctx.fillStyle = `rgba(34, 197, 94, ${(emeraldFlash * 0.65).toFixed(2)})`;
      ctx.fillRect(-12, -12, w + 24, h + 24);
      ctx.fillStyle = `rgba(236, 253, 245, ${(emeraldFlash * 0.55).toFixed(2)})`;
      ctx.fillRect(-12, -12, w + 24, h + 24);
    }

    ctx.restore();

    // Letterbox bars (unshaken)
    ctx.fillStyle = '#020408';
    ctx.fillRect(0, 0, w, 14);
    ctx.fillRect(0, h - 14, w, 14);

    this._drawSubtitle(ctx, w, h, t);

    // Blinking skip hint
    if (Math.floor(t * 2.5) % 2 === 0 || t < 2) {
      ctx.textAlign = 'right';
      ctx.font = 'bold 7px monospace';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText('[ESPAÇO/ENTER/ESC/START] PULAR', w - 10, h - 4);
    }

    if (this.fadingOut) {
      const a = Math.min(1, this.fadeTimer / 0.32);
      ctx.fillStyle = `rgba(4,6,12,${a.toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }
}
