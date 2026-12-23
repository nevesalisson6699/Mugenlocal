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
    this.farStars = Array.from({ length: 28 }, (_, i) => ({
      x: (i * 71) % 512,
      y: 8 + ((i * 37) % 128),
      size: 1,
      phase: i * 0.9,
    }));
    this.nearStars = Array.from({ length: 36 }, (_, i) => ({
      x: (i * 53) % 512,
      y: 6 + ((i * 29) % 142),
      size: i % 6 === 0 ? 2 : 1,
      phase: i * 1.3,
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

  _drawDoomThrone(ctx, cx, daisY) {
    const t = this.time;
    const reacting = this.doomReactionTimer > 0;
    const isKO = this.doomReaction === 'ko' && reacting;
    const maxDur = isKO ? 2.2 : 1.4;
    const reactP = reacting ? Math.min(1, this.doomReactionTimer / maxDur) : 0;
    const shakeX = reacting ? Math.round(Math.sin(t * 62) * 1.4 * reactP) : 0;
    const shakeY = reacting ? Math.round(Math.cos(t * 74) * 1.0 * reactP) : 0;
    const ox = Math.round(cx + shakeX);
    const oy = Math.round(daisY + shakeY);
    const breath = Math.sin(t * 2.6) * 1.5;
    const doom = reacting
      ? spriteLoader.getCutsceneLayer('doom', 'cast') || spriteLoader.getCutscene('doom')
      : spriteLoader.getCutscene('doom');

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    const haloRadius = reacting ? 58 + reactP * 12 : 46 + breath;
    const auraGrad = ctx.createRadialGradient(ox, oy - 32, 2, ox, oy - 32, haloRadius);
    auraGrad.addColorStop(0, reacting ? 'rgba(134, 239, 172, 0.48)' : 'rgba(74, 222, 128, 0.28)');
    auraGrad.addColorStop(0.55, 'rgba(22, 163, 74, 0.12)');
    auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(ox, oy - 32, haloRadius, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 3; i++) {
      const angle = t * (0.55 + i * 0.08) + i * (Math.PI * 2 / 3);
      const orbX = ox + Math.cos(angle) * (28 + i * 3);
      const orbY = oy - 34 + Math.sin(angle) * 12;
      const radius = (reacting ? 3.5 : 2.4) + Math.sin(t * 3 + i) * 0.5;
      const orbGrad = ctx.createRadialGradient(orbX, orbY, 0, orbX, orbY, radius * 2.5);
      orbGrad.addColorStop(0, '#ecfdf5');
      orbGrad.addColorStop(0.35, '#4ade80');
      orbGrad.addColorStop(1, 'rgba(34, 197, 94, 0)');
      ctx.fillStyle = orbGrad;
      ctx.beginPath();
      ctx.arc(orbX, orbY, radius * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(orbX, orbY, radius * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = '#ecfdf5';
      ctx.fill();
    }

    if (doom && doom.naturalWidth && doom.naturalHeight) {
      const width = 42;
      const height = width * doom.naturalHeight / doom.naturalWidth;
      ctx.globalAlpha = 0.98;
      ctx.drawImage(doom, ox - width / 2, oy - height + breath, width, height);
    }

    // Balcony parapet sits in front of the real Doom sprite.
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#05080f';
    ctx.fillRect(ox - 32, oy - 4, 64, 11);
    ctx.fillStyle = '#334155';
    ctx.fillRect(ox - 29, oy - 4, 58, 4);
    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(ox - 29, oy - 5, 58, 1);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(ox - 26, oy + 2, 52, 5);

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

    // Throne balcony & real Dr. Doom sprite watching over Battleworld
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

    // Low-opacity nebula clouds behind the two parallax star layers.
    for (const cloud of [
      { x: 118, y: 76, r: 92, color: 'rgba(88, 28, 135, 0.09)' },
      { x: 374, y: 126, r: 108, color: 'rgba(14, 116, 144, 0.07)' },
    ]) {
      const x = ((cloud.x - camOffsetPx * 0.035) % viewW + viewW) % viewW;
      const nebula = ctx.createRadialGradient(x, cloud.y, 0, x, cloud.y, cloud.r);
      nebula.addColorStop(0, cloud.color);
      nebula.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = nebula;
      ctx.fillRect(x - cloud.r, cloud.y - cloud.r, cloud.r * 2, cloud.r * 2);
    }

    for (const [stars, parallax, opacity] of [
      [this.farStars, 0.035, 0.58],
      [this.nearStars, 0.12, 0.82],
    ]) {
      for (const st of stars) {
        if (Math.sin(this.time * 2.5 + st.phase) <= -0.35) continue;
        const x = ((st.x * viewW / 512 - camOffsetPx * parallax) % viewW + viewW) % viewW;
        ctx.globalAlpha = opacity;
        ctx.fillStyle = st.size === 2 ? '#e2e8f0' : '#94a3b8';
        ctx.fillRect(Math.round(x), st.y, st.size, st.size);
      }
    }
    ctx.globalAlpha = 1;

    // 1.5. Subtle distant planets in sky parallax (behind islands & fortress)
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

    // Soft circular dust puffs
    for (const p of this.dustParticles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      const radius = p.s * (0.35 + (1 - a) * 0.25);
      const puff = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
      puff.addColorStop(0, p.color);
      puff.addColorStop(1, 'rgba(203, 213, 225, 0)');
      ctx.fillStyle = puff;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
