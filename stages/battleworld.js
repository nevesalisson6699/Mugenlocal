/**
 * MUGEN: BATTLEWORLD — Arena Mundo Bélico (Pixel Art 16-bit nativo para 512×288)
 */

import { spriteLoader } from '../engine/spriteLoader.js';

export const WORLD_WIDTH = 2000;
export const FLOOR_Y = 610;
export const LEFT_WALL = 80;
export const RIGHT_WALL = 1920;

export class BattleworldStage {
  constructor() {
    this.time = 0;
    this.lightningAlpha = 0;
    this.nextLightning = 4.2;
    this.onLightning = null;
    this.impactMarks = [];
    this.dustParticles = [];
    this.doomLookX = 0;
    this.doomTargetLookX = 0;
    this.doomReaction = 'idle';
    this.doomReactionTimer = 0;
    this.stars = Array.from({ length: 42 }, (_, i) => ({
      x: (i * 53) % 512,
      y: 8 + ((i * 29) % 128),
      size: i % 5 === 0 ? 2 : 1,
      phase: i * 0.9,
    }));
    this.embers = Array.from({ length: 28 }, (_, i) => ({
      x: (i * 71) % WORLD_WIDTH,
      y: 160 + ((i * 83) % (FLOOR_Y - 160)),
      speedY: -22 - (i % 4) * 10,
      drift: (i % 2 === 0 ? 1 : -1) * (10 + (i % 3) * 6),
      size: i % 2 === 0 ? 6 : 8,
      color: i % 3 === 0 ? '#4ade80' : i % 3 === 1 ? '#fb923c' : '#a855f7',
    }));
  }

  reset() {
    this.impactMarks = [];
    this.dustParticles = [];
    this.doomLookX = 0;
    this.doomTargetLookX = 0;
    this.doomReaction = 'idle';
    this.doomReactionTimer = 0;
  }

  setFightContext(midX) {
    const norm = Math.max(-1, Math.min(1, (midX - WORLD_WIDTH * 0.5) / 650));
    this.doomTargetLookX = norm;
  }

  triggerDoomReaction(kind) {
    this.doomReaction = kind === 'ko' ? 'ko' : 'super';
    this.doomReactionTimer = kind === 'ko' ? 2.2 : 1.4;
  }

  getDoomDebugState() {
    return {
      lookX: Number(this.doomLookX.toFixed(2)),
      reaction: this.doomReaction,
      reactionTimer: Number(this.doomReactionTimer.toFixed(2)),
    };
  }

  addImpactMark(x, intensity = 1) {
    this.impactMarks.push({
      x: Math.round(Math.max(LEFT_WALL, Math.min(RIGHT_WALL, x))),
      width: Math.round(44 + intensity * 38),
      alpha: Math.min(0.95, 0.55 + intensity * 0.25),
      seed: Math.floor(Math.random() * 100),
    });
    if (this.impactMarks.length > 20) this.impactMarks.shift();
  }

  spawnDust(x, y, dir = 0, count = 6, color = '#cbd5e1') {
    for (let i = 0; i < count; i++) {
      this.dustParticles.push({
        x: x + (Math.random() - 0.5) * 30,
        y: y - Math.random() * 10,
        vx: dir * (40 + Math.random() * 85) + (Math.random() - 0.5) * 105,
        vy: -35 - Math.random() * 90,
        s: i % 2 === 0 ? 8 : 12,
        life: 0.35 + Math.random() * 0.28,
        maxLife: 0.63,
        color,
      });
    }
    if (this.dustParticles.length > 110) {
      this.dustParticles.splice(0, this.dustParticles.length - 110);
    }
  }

  update(dt) {
    this.time += dt;
    this.nextLightning -= dt;
    if (this.nextLightning <= 0) {
      this.lightningAlpha = 0.72;
      this.nextLightning = 4.6 + Math.random() * 5.0;
      if (this.onLightning) this.onLightning();
    }
    if (this.lightningAlpha > 0) {
      this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 2.5);
    }

    for (const e of this.embers) {
      e.y += e.speedY * dt;
      e.x += Math.sin(this.time + e.y * 0.02) * e.drift * dt;
      if (e.y < 120) {
        e.y = FLOOR_Y - 12;
        e.x = (e.x + 317) % WORLD_WIDTH;
      }
    }

    for (let i = this.dustParticles.length - 1; i >= 0; i--) {
      const p = this.dustParticles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 150 * dt;
      p.life -= dt;
      if (p.life <= 0) this.dustParticles.splice(i, 1);
    }

    // Smooth Dr. Doom throne gaze & reaction decay
    this.doomLookX += (this.doomTargetLookX - this.doomLookX) * Math.min(1, dt * 5);
    if (this.doomReactionTimer > 0) {
      this.doomReactionTimer = Math.max(0, this.doomReactionTimer - dt);
      if (this.doomReactionTimer <= 0) {
        this.doomReaction = 'idle';
      }
    }
  }

  _drawPixelRift(ctx, cx, cy, len, stepY, color) {
    const segs = 12;
    const x0 = Math.round(cx - len * 0.5);
    for (let i = 0; i < segs; i++) {
      const t = i / segs;
      const px = Math.round(x0 + t * len);
      const zig = (i % 2 === 0 ? -2 : 2) + Math.round(t * stepY);
      const py = Math.round(cy + zig);
      ctx.fillStyle = color;
      ctx.fillRect(px, py - 2, Math.ceil(len / segs) + 1, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px + 1, py, Math.ceil(len / segs) - 1, 1);
    }
  }

  _drawDoomThrone(ctx, cx, daisY) {
    const t = this.time;
    const reacting = this.doomReactionTimer > 0;
    const isKO = this.doomReaction === 'ko' && reacting;
    const maxDur = isKO ? 2.2 : 1.4;
    const reactP = reacting ? Math.min(1, this.doomReactionTimer / maxDur) : 0;

    // Subtle throne tremor during Super / K.O. reaction
    const shakeX = reacting ? Math.round(Math.sin(t * 62) * 1.4 * reactP) : 0;
    const shakeY = reacting ? Math.round(Math.cos(t * 74) * 1.0 * reactP) : 0;
    const ox = Math.round(cx + shakeX);
    const oy = Math.round(daisY + shakeY);

    const breath = Math.sin(t * 2.6);
    const bodyLift = Math.round(breath * 0.9);
    const capeSway = Math.round(Math.sin(t * 2.8) * 2.2);
    const eyeShift = Math.round(this.doomLookX * 2);

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // 1. Soft circular emerald radial backlight (replaces flat green rectangle!)
    const auraR = reacting ? 64 + reactP * 24 : 44 + breath * 3;
    const auraGrad = ctx.createRadialGradient(ox, oy - 24, 3, ox, oy - 24, auraR);
    auraGrad.addColorStop(0, reacting ? 'rgba(134, 239, 172, 0.72)' : 'rgba(74, 222, 128, 0.36)');
    auraGrad.addColorStop(0.45, reacting ? 'rgba(34, 197, 94, 0.36)' : 'rgba(22, 163, 74, 0.16)');
    auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(ox, oy - 24, auraR, 0, Math.PI * 2);
    ctx.fill();

    // 2. Stepped stone dais with gold trim & emerald runes
    ctx.fillStyle = '#05080f';
    ctx.fillRect(ox - 30, oy - 2, 60, 10);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(ox - 28, oy, 56, 6);
    ctx.fillStyle = '#334155';
    ctx.fillRect(ox - 24, oy - 4, 48, 4);
    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(ox - 24, oy - 4, 48, 1);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(ox - 16, oy + 2, 6, 2);
    ctx.fillRect(ox - 3, oy + 2, 6, 2);
    ctx.fillRect(ox + 10, oy + 2, 6, 2);

    // 3. Tall Gothic Dark-Stone Throne Backrest + Gold/Emerald Finials
    ctx.fillStyle = '#05080f';
    ctx.fillRect(ox - 18, oy - 54, 36, 50);
    ctx.fillStyle = '#111827';
    ctx.fillRect(ox - 16, oy - 52, 32, 48);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(ox - 13, oy - 48, 26, 40);
    // Gold vertical trim strips
    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(ox - 16, oy - 52, 2, 48);
    ctx.fillRect(ox + 14, oy - 52, 2, 48);
    // Crown spires & glowing emerald throne gem
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ox - 18, oy - 60, 5, 8);
    ctx.fillRect(ox + 13, oy - 60, 5, 8);
    ctx.fillRect(ox - 6, oy - 64, 12, 12);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(ox - 17, oy - 61, 3, 2);
    ctx.fillRect(ox + 14, oy - 61, 3, 2);
    ctx.fillRect(ox - 3, oy - 65, 6, 2);
    ctx.fillStyle = reacting ? '#ecfdf5' : '#4ade80';
    ctx.fillRect(ox - 2, oy - 59, 4, 4);

    // 4. Gently billowing dark-teal cloak draped behind/beside throne
    ctx.fillStyle = '#062c2b';
    ctx.fillRect(ox - 14 + Math.round(capeSway * 0.4), oy - 36, 28, 30);
    ctx.fillStyle = '#0f4c45';
    ctx.fillRect(ox - 17 + capeSway, oy - 22, 10, 18);
    ctx.fillRect(ox + 7 + Math.round(capeSway * 0.7), oy - 20, 9, 16);

    // 5. Seated Dr. Doom Armored Body
    // Silver greaves & boots resting firmly on dais
    ctx.fillStyle = '#05080f';
    ctx.fillRect(ox - 10, oy - 16, 8, 12);
    ctx.fillRect(ox + 2, oy - 16, 8, 12);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(ox - 9, oy - 15, 6, 10);
    ctx.fillRect(ox + 3, oy - 15, 6, 10);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(ox - 8, oy - 14, 2, 7);
    ctx.fillRect(ox + 4, oy - 14, 2, 7);
    // Knees / seated thighs
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ox - 10, oy - 18, 8, 3);
    ctx.fillRect(ox + 2, oy - 18, 8, 3);

    // Dark-teal tunic + belt + breathing torso
    ctx.fillStyle = '#052e26';
    ctx.fillRect(ox - 9, oy - 34 + bodyLift, 18, 17);
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(ox - 7, oy - 33 + bodyLift, 14, 15);
    ctx.fillStyle = '#14b8a6';
    ctx.fillRect(ox - 4, oy - 32 + bodyLift, 5, 9);
    // Gold belt buckle
    ctx.fillStyle = '#92400e';
    ctx.fillRect(ox - 8, oy - 20 + bodyLift, 16, 3);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(ox - 2, oy - 20 + bodyLift, 4, 3);

    // Shoulders & twin golden cloak clasps
    ctx.fillStyle = '#475569';
    ctx.fillRect(ox - 13, oy - 34 + bodyLift, 5, 6);
    ctx.fillRect(ox + 8, oy - 34 + bodyLift, 5, 6);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(ox - 12, oy - 33 + bodyLift, 3, 2);
    ctx.fillRect(ox + 9, oy - 33 + bodyLift, 3, 2);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(ox - 6, oy - 33 + bodyLift, 3, 3);
    ctx.fillRect(ox + 3, oy - 33 + bodyLift, 3, 3);

    // Heavy carved throne armrests (drawn in front of lower legs edges)
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(ox - 21, oy - 22, 8, 18);
    ctx.fillRect(ox + 13, oy - 22, 8, 18);
    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(ox - 21, oy - 22, 8, 2);
    ctx.fillRect(ox + 13, oy - 22, 8, 2);

    // Left armored hand resting calmly on left armrest
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ox - 17, oy - 25 + bodyLift, 6, 4);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(ox - 16, oy - 25 + bodyLift, 3, 2);

    // Right armored arm raised holding floating spinning emerald energy orb
    const handLift = reacting ? -5 : 0;
    const armY = oy - 35 + bodyLift + handLift;
    ctx.fillStyle = '#64748b';
    ctx.fillRect(ox + 11, armY + 2, 5, 7);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ox + 13, armY - 1, 6, 5);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(ox + 14, armY - 1, 3, 2);

    // Floating spinning emerald energy orb
    const orbX = ox + 17;
    const orbY = armY - 8 + Math.round(Math.sin(t * 4.5) * 1.5);
    const orbR = reacting ? 14 + reactP * 9 : 8 + Math.sin(t * 6) * 1.2;
    const orbGrad = ctx.createRadialGradient(orbX, orbY, 1, orbX, orbY, orbR);
    orbGrad.addColorStop(0, '#ecfdf5');
    orbGrad.addColorStop(0.35, reacting ? '#86efac' : '#4ade80');
    orbGrad.addColorStop(0.7, 'rgba(34, 197, 94, 0.35)');
    orbGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(orbX, orbY, orbR, 0, Math.PI * 2);
    ctx.fill();

    // 4 orbiting pixel sparks around the orb
    for (let i = 0; i < 4; i++) {
      const a = t * (reacting ? 9.5 : 4.2) + (i * Math.PI) / 2;
      const sx = Math.round(orbX + Math.cos(a) * (reacting ? 9 : 6));
      const sy = Math.round(orbY + Math.sin(a) * (reacting ? 6 : 4));
      ctx.fillStyle = i % 2 === 0 ? '#ecfdf5' : '#4ade80';
      ctx.fillRect(sx, sy, 2, 2);
    }

    // Expanding circular shockwave flare during Super / K.O. reaction!
    if (reacting) {
      const waveP = 1 - reactP;
      ctx.strokeStyle = isKO ? '#ecfdf5' : '#86efac';
      ctx.globalAlpha = (1 - waveP) * 0.85;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(orbX, orbY, 8 + waveP * 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 6. Hooded Head, Silver Iron Mask & Fighter-Tracking Emerald Eyes!
    const hy = oy - 47 + bodyLift;
    ctx.fillStyle = '#052e26';
    ctx.fillRect(ox - 7, hy, 14, 13);
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(ox - 6, hy + 1, 12, 11);
    // Silver iron face mask inside deep hood shadow
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ox - 4, hy + 3, 8, 9);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ox - 3, hy + 4, 6, 7);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(ox - 2, hy + 4, 2, 5);
    // Glowing emerald eyes tracking (f1.x + f2.x) / 2!
    const eyeCol = reacting ? '#ecfdf5' : '#4ade80';
    ctx.fillStyle = eyeCol;
    ctx.fillRect(ox - 3 + eyeShift, hy + 6, 2, 1);
    ctx.fillRect(ox + 1 + eyeShift, hy + 6, 2, 1);

    ctx.restore();
  }

  _drawPixelFortress(ctx, camOffsetPx) {
    const cx = Math.round(256 - camOffsetPx * 0.28);
    const baseY = 216;

    // Gothic pixel citadel spires
    const spires = [
      [-92, 68, 22],
      [-58, 98, 24],
      [0, 128, 52],
      [58, 98, 24],
      [92, 68, 22],
    ];
    for (const [ox, h, w] of spires) {
      const sx = cx + ox;
      // Outer dark ink frame + slate body
      ctx.fillStyle = '#05080f';
      ctx.fillRect(sx - Math.floor(w / 2) - 1, baseY - h, w + 2, h);
      ctx.fillStyle = '#111827';
      ctx.fillRect(sx - Math.floor(w / 2), baseY - Math.floor(h * 0.72), w, Math.floor(h * 0.72));
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(sx + Math.floor(w / 2) - 4, baseY - Math.floor(h * 0.72), 3, Math.floor(h * 0.72));
      // Stepped spire tip
      for (let row = 0; row < 5; row++) {
        const rw = Math.max(2, Math.round(w * (1 - row * 0.2)));
        ctx.fillStyle = row % 2 === 0 ? '#0f172a' : '#1e293b';
        ctx.fillRect(sx - Math.floor(rw / 2), baseY - Math.floor(h * (0.72 + row * 0.06)), rw, 6);
      }
      // Emerald glowing slit windows
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(sx - 1, baseY - Math.floor(h * 0.56), 2, 10);
    }

    // Throne balcony & animated seated Dr. Doom watching over Battleworld
    this._drawDoomThrone(ctx, cx, baseY - 68);

    // Tattered animated emerald pixel banners
    const sway = Math.floor(Math.sin(this.time * 3) * 2);
    for (const bx of [cx - 58, cx + 58]) {
      ctx.fillStyle = '#15803d';
      ctx.fillRect(bx - 4, baseY - 58, 8, 22);
      ctx.fillStyle = '#166534';
      ctx.fillRect(bx - 4 + sway, baseY - 36, 8, 12);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(bx - 1, baseY - 52, 2, 10);
    }
  }

  renderBackground(ctx, viewW, viewH, cameraX) {
    ctx.imageSmoothingEnabled = false;
    const camOffsetPx = (cameraX - WORLD_WIDTH * 0.5) * 0.4;

    // 1. Stepped 16-bit sky bands (no smooth anti-aliased gradients)
    const skyBands = [
      [0, 38, '#050811'],
      [38, 36, '#0d0c21'],
      [74, 34, '#17112d'],
      [108, 34, '#161b33'],
      [142, 34, '#12242c'],
      [176, 40, '#0d1a22'],
      [216, 72, '#090f18'],
    ];
    for (const [y, h, col] of skyBands) {
      ctx.fillStyle = col;
      ctx.fillRect(0, y, viewW, h);
    }

    // Pixel checkerboard dither seam between sky bands
    for (let i = 1; i < skyBands.length - 1; i++) {
      const sy = skyBands[i][0];
      ctx.fillStyle = skyBands[i][2];
      for (let x = 0; x < viewW; x += 4) {
        ctx.fillRect(x, sy - 2, 2, 2);
        ctx.fillRect(x + 2, sy, 2, 2);
      }
    }

    // Twinkling pixel stars
    for (const st of this.stars) {
      const on = Math.sin(this.time * 2.5 + st.phase) > -0.35;
      if (!on) continue;
      ctx.fillStyle = st.size === 2 ? '#cbd5e1' : '#64748b';
      ctx.fillRect(st.x, st.y, st.size, st.size);
    }

    // 1.5. Subtle distant planets in sky parallax (behind rifts, islands & fortress)
    const skyPlanets = [
      { id: 'ringed', baseX: 426, y: 104, h: 86, parallax: 0.09, alpha: 0.72 },
      { id: 'crimson', baseX: 82, y: 84, h: 40, parallax: 0.07, alpha: 0.68 },
      { id: 'void_planet', baseX: 162, y: 60, h: 26, parallax: 0.05, alpha: 0.62 },
    ];
    for (const sp of skyPlanets) {
      const img = spriteLoader.getPlanet(sp.id);
      if (!img || !img.naturalWidth || !img.naturalHeight) continue;
      const ratio = img.naturalWidth / img.naturalHeight;
      const dh = Math.round(sp.h);
      const dw = Math.round(dh * ratio);
      const dx = Math.round(sp.baseX - camOffsetPx * sp.parallax - dw * 0.5);
      const dy = Math.round(sp.y - dh * 0.5);
      ctx.globalAlpha = sp.alpha;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, dx, dy, dw, dh);
    }
    ctx.globalAlpha = 1;

    // 2. Jagged pixel-stepped dimensional rifts (slow parallax)
    const rShift = Math.round(-camOffsetPx * 0.12);
    this._drawPixelRift(ctx, 84 + rShift, 52, 84, -18, '#f97316');
    this._drawPixelRift(ctx, 430 + rShift, 58, 92, 16, '#38bdf8');
    this._drawPixelRift(ctx, 174 + rShift, 36, 68, 12, '#a855f7');
    this._drawPixelRift(ctx, 338 + rShift, 44, 72, -14, '#22c55e');

    // Periodic emerald pixel lightning bolt
    if (this.lightningAlpha > 0.12) {
      ctx.fillStyle = 'rgba(74, 222, 128, 0.16)';
      ctx.fillRect(0, 0, viewW, viewH);
      const lx = Math.round(256 - camOffsetPx * 0.18);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(lx, 0, 4, 48);
      ctx.fillRect(lx - 10, 44, 14, 4);
      ctx.fillRect(lx - 10, 44, 4, 46);
      ctx.fillRect(lx - 10, 86, 18, 4);
      ctx.fillRect(lx + 4, 86, 4, 52);
      ctx.fillStyle = '#ecfdf5';
      ctx.fillRect(lx + 1, 0, 2, 46);
      ctx.fillRect(lx - 9, 46, 2, 42);
      ctx.fillRect(lx + 5, 88, 2, 48);
    }

    // 3. Distant floating pixel islands
    const islandShift = Math.round(-camOffsetPx * 0.2);
    const islands = [
      [56, 114, 38, 14],
      [452, 108, 44, 16],
      [132, 82, 26, 10],
      [384, 86, 28, 10],
    ];
    for (const [ix, iy, iw, ih] of islands) {
      const fy = Math.round(iy + Math.sin(this.time * 1.4 + ix * 0.05) * 3);
      const x = ix + islandShift - Math.floor(iw / 2);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x, fy, iw, 4);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 4, fy + 4, iw - 8, ih - 4);
      ctx.fillRect(x + 10, fy + ih, Math.max(6, iw - 20), 6);
    }

    // 4. Dr. Doom's 16-bit Pixel Fortress & Throne
    this._drawPixelFortress(ctx, camOffsetPx);

    // 5. Midground blocky jagged mountain range
    const mShift = Math.round(-camOffsetPx * 0.42);
    const ridgeHeights = [192, 170, 152, 176, 148, 166, 188, 158, 144, 168, 182, 154, 172, 190];
    ctx.fillStyle = '#0c1320';
    for (let i = 0; i < ridgeHeights.length; i++) {
      const rx = -80 + i * 52 + mShift;
      const ry = ridgeHeights[i];
      ctx.fillRect(rx, ry, 54, viewH - ry);
      ctx.fillStyle = '#152036';
      ctx.fillRect(rx + 8, ry - 10, 36, 12);
      ctx.fillStyle = '#0c1320';
    }
  }

  renderArenaFloor(ctx) {
    // Broken pixel stone pillars in world space
    const pillarXs = [220, 560, 1000, 1440, 1780];
    for (let i = 0; i < pillarXs.length; i++) {
      const px = pillarXs[i];
      const ph = i === 2 ? 120 : 175 + (i % 2) * 45;
      ctx.fillStyle = '#090d16';
      ctx.fillRect(px - 26, FLOOR_Y - ph - 4, 52, ph + 4);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(px - 22, FLOOR_Y - ph, 44, ph);
      ctx.fillStyle = '#334155';
      ctx.fillRect(px + 10, FLOOR_Y - ph, 12, ph);
      // Cracked blocks
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(px - 22, FLOOR_Y - ph + 40, 44, 4);
      ctx.fillRect(px - 22, FLOOR_Y - ph + 90, 44, 4);
      // Emerald glowing rune strip
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(px - 4, FLOOR_Y - ph + 16, 8, ph - 28);
      ctx.fillStyle = '#86efac';
      ctx.fillRect(px - 2, FLOOR_Y - ph + 20, 4, ph - 36);
    }

    // Arena floor slab (stepped 16-bit stone & riveted metal blocks)
    ctx.fillStyle = '#05080f';
    ctx.fillRect(0, FLOOR_Y - 2, WORLD_WIDTH, 224);

    // Metallic top lip
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, FLOOR_Y, WORLD_WIDTH, 6);
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, FLOOR_Y + 6, WORLD_WIDTH, 8);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(0, FLOOR_Y + 14, WORLD_WIDTH, 4);

    // Blocky stone bricks
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, FLOOR_Y + 18, WORLD_WIDTH, 52);
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, FLOOR_Y + 70, WORLD_WIDTH, 140);

    for (let x = 0; x < WORLD_WIDTH; x += 80) {
      // Mortar seams
      ctx.fillStyle = '#090d16';
      ctx.fillRect(x, FLOOR_Y + 18, 4, 150);
      ctx.fillRect(x + 40, FLOOR_Y + 52, 4, 120);
      // Brick highlight top edge
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 6, FLOOR_Y + 20, 68, 4);
      // Pixel rivets on metal rim
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x + 36, FLOOR_Y + 4, 4, 4);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 38, FLOOR_Y + 6, 4, 4);
    }

    // Arena boundary energy posts (LEFT_WALL / RIGHT_WALL)
    for (const wx of [LEFT_WALL, RIGHT_WALL]) {
      for (let y = FLOOR_Y - 240; y < FLOOR_Y; y += 28) {
        ctx.fillStyle = (Math.floor(y / 28) + Math.floor(this.time * 6)) % 2 === 0 ? '#4ade80' : '#15803d';
        ctx.fillRect(wx - 4, y, 8, 16);
      }
    }

    // Pixel impact crack marks
    for (const m of this.impactMarks) {
      ctx.save();
      ctx.globalAlpha = m.alpha;
      ctx.fillStyle = '#05080f';
      ctx.fillRect(m.x - Math.floor(m.width * 0.5), FLOOR_Y + 6, m.width, 8);
      ctx.fillRect(m.x - Math.floor(m.width * 0.35), FLOOR_Y + 14, Math.floor(m.width * 0.7), 6);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(m.x - 10, FLOOR_Y + 8, 20, 3);
      ctx.fillRect(m.x - 2, FLOOR_Y + 12, 4, 10);
      ctx.restore();
    }

    // Square pixel dimensional embers
    for (const e of this.embers) {
      ctx.fillStyle = e.color;
      ctx.globalAlpha = 0.72;
      ctx.fillRect(Math.round(e.x), Math.round(e.y), e.size, e.size);
    }
    ctx.globalAlpha = 1;

    // Square pixel dust particles
    for (const p of this.dustParticles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = a;
      ctx.fillRect(Math.round(p.x - p.s * 0.5), Math.round(p.y - p.s * 0.5), p.s, p.s);
    }
    ctx.globalAlpha = 1;
  }
}
