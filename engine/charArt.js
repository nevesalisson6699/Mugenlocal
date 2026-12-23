/**
 * MUGEN: BATTLEWORLD — Sprites Pixel Art 16-bit Fallback (`charArt.js`) v0.3.0-beta
 *
 * - Renderiza sprites em grade pixel baixa resolução (`48×56` para Goku/Naruto/Salsicha,
 *   `64×64` para Hulk e `64×72` para Dr. Doom) com sombreamento em 3 tons e contorno
 *   automático de 1px escuro (`#0b0d14`) em offscreen canvas com cache.
 * - Desenha sempre com `imageSmoothingEnabled = false` para estética arcade 16-bit nítida.
 * - Usa `spriteLoader.getPortrait(id)` quando houver retrato PNG externo registrado.
 */

import { drawPixelCanvasTinted, spriteLoader } from './spriteLoader.js';

const OUTLINE_RGBA = [11, 13, 20, 255]; // #0b0d14
const spriteCache = new Map();

function createPixelSurface(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  const px = (x, y, col) => {
    g.fillStyle = col;
    g.fillRect(Math.floor(x), Math.floor(y), 1, 1);
  };
  const rect = (x, y, rw, rh, col) => {
    g.fillStyle = col;
    g.fillRect(Math.floor(x), Math.floor(y), Math.floor(rw), Math.floor(rh));
  };
  const tri = (x0, y0, x1, y1, x2, y2, col) => {
    const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
    const maxY = Math.min(h - 1, Math.ceil(Math.max(y0, y1, y2)));
    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
    const maxX = Math.min(w - 1, Math.ceil(Math.max(x0, x1, x2)));
    g.fillStyle = col;
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(area) < 0.001) return;
    const sign = area > 0 ? 1 : -1;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const cx = x + 0.5;
        const cy = y + 0.5;
        const w0 = ((x1 - x0) * (cy - y0) - (cx - x0) * (y1 - y0)) * sign;
        const w1 = ((x2 - x1) * (cy - y1) - (cx - x1) * (y2 - y1)) * sign;
        const w2 = ((x0 - x2) * (cy - y2) - (cx - x2) * (y0 - y2)) * sign;
        if (w0 >= -0.01 && w1 >= -0.01 && w2 >= -0.01) g.fillRect(x, y, 1, 1);
      }
    }
  };
  const limb = (x1, y1, x2, y2, r, col, shade, hi = null) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 1.5));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = Math.round(x1 + (x2 - x1) * t);
      const cy = Math.round(y1 + (y2 - y1) * t);
      const d = Math.max(1, Math.round(r));
      rect(cx - d + 1, cy - d + 1, d * 2 - 1, d * 2 - 1, shade);
      rect(cx - d + 1, cy - d + 1, Math.max(1, d * 2 - 2), Math.max(1, d * 2 - 2), col);
      if (hi && d >= 2) px(cx - d + 1, cy - d + 1, hi);
    }
  };
  return { canvas: c, ctx: g, w, h, px, rect, tri, limb };
}

/**
 * Passada automática de contorno 1px escuro em torno dos pixels opacos (estilo SNES/Neo Geo)
 */
function applyPixelOutline(canvas, rgba = OUTLINE_RGBA) {
  const g = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  const img = g.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(img.data);
  const dst = img.data;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (src[idx + 3] > 20) continue;
      let neighbor = false;
      if (x > 0 && src[(y * w + (x - 1)) * 4 + 3] > 180) neighbor = true;
      else if (x < w - 1 && src[(y * w + (x + 1)) * 4 + 3] > 180) neighbor = true;
      else if (y > 0 && src[((y - 1) * w + x) * 4 + 3] > 180) neighbor = true;
      else if (y < h - 1 && src[((y + 1) * w + x) * 4 + 3] > 180) neighbor = true;
      if (neighbor) {
        dst[idx] = rgba[0];
        dst[idx + 1] = rgba[1];
        dst[idx + 2] = rgba[2];
        dst[idx + 3] = rgba[3];
      }
    }
  }
  g.putImageData(img, 0, 0);
}

// 3-tone palettes (shade / base / highlight)
const PALETTES = {
  goku: {
    skin: ['#c9875c', '#f2bd93', '#ffe0c4'],
    hair: ['#0b0e18', '#1a2033', '#3b486b'],
    superHair: ['#c2870e', '#facc15', '#fef9c3'],
    gi: ['#b83b0a', '#f97316', '#fdba74'],
    blue: ['#172554', '#1d4ed8', '#60a5fa'],
    gold: ['#a16207', '#facc15', '#fef9c3'],
    eye: '#0f172a',
    superEye: '#22d3ee',
  },
  naruto: {
    skin: ['#c88b61', '#f4c49c', '#ffe2c7'],
    hair: ['#ca8a04', '#facc15', '#fef08a'],
    jacket: ['#b83b0a', '#f97316', '#fdba74'],
    dark: ['#090b10', '#1f2937', '#475569'],
    metal: ['#475569', '#cbd5e1', '#f8fafc'],
    ribbon: ['#172554', '#1e40af', '#60a5fa'],
    band: ['#94a3b8', '#e2e8f0', '#ffffff'],
    eye: '#2563eb',
    superEye: '#fb923c',
  },
  hulk: {
    skin: ['#1e5628', '#3fa34d', '#7ee07e'],
    hair: ['#05070b', '#182026', '#364152'],
    pants: ['#3b0764', '#6b21a8', '#a855f7'],
    teeth: '#e2e8f0',
    eye: '#86efac',
    superEye: '#fef08a',
  },
  salsicha: {
    skin: ['#c9926b', '#f6cfb0', '#ffe6d1'],
    hair: ['#45230e', '#784824', '#a86b3a'],
    shirt: ['#1f5e16', '#4ea832', '#86efac'],
    pants: ['#3d1a11', '#6d3528', '#9a5440'],
    shoes: ['#0f172a', '#334155', '#64748b'],
    eye: '#4ade80',
    superEye: '#fef08a',
  },
};

function mapPose(state, animTime) {
  switch (state) {
    case 'WALK_F':
    case 'WALK_B':
      return `walk_${Math.floor(animTime * 10) % 4}`;
    case 'CROUCH':
      return 'crouch';
    case 'JUMP':
      return 'jump';
    case 'ATTACK_LIGHT':
      return 'light';
    case 'ATTACK_HEAVY':
      return 'heavy';
    case 'ATTACK_AIR':
      return 'air';
    case 'ATTACK_SPECIAL':
      return 'special';
    case 'ATTACK_SUPER':
      return 'super';
    case 'BLOCK_STAND':
    case 'BLOCK_CROUCH':
      return 'block';
    case 'HITSTUN':
      return 'hit';
    case 'KNOCKDOWN':
    case 'GETUP':
    case 'DEFEAT':
      return 'ko';
    case 'VICTORY':
      return 'victory';
    default:
      return `idle_${Math.floor(animTime * 3.2) % 2}`;
  }
}

function getPoseOffsets(pose, isMassive = false) {
  const o = {
    bob: 0, crouch: 0, lean: 0,
    lx: isMassive ? -9 : -6, ly: 0,
    rx: isMassive ? 9 : 6, ry: 0,
    alx: isMassive ? -11 : -7, aly: 0,
    arx: isMassive ? 11 : 7, ary: 0,
    kick: false, punch: false, slam: false, blast: false, block: false, ko: false, victory: false,
  };
  if (pose === 'idle_1') o.bob = 1;
  else if (pose === 'walk_0') { o.lx = -9; o.rx = 9; o.bob = -1; }
  else if (pose === 'walk_1') { o.lx = -4; o.rx = 4; o.bob = 0; }
  else if (pose === 'walk_2') { o.lx = 8; o.rx = -8; o.bob = -1; }
  else if (pose === 'walk_3') { o.lx = 3; o.rx = -3; o.bob = 0; }
  else if (pose === 'crouch') { o.crouch = 9; o.lx = -9; o.rx = 8; o.lean = 2; }
  else if (pose === 'jump') { o.ly = -5; o.ry = -3; o.lx = -8; o.rx = 7; o.aly = -6; o.ary = -6; }
  else if (pose === 'light') { o.lean = 3; o.arx = isMassive ? 24 : 18; o.ary = -2; o.punch = true; }
  else if (pose === 'heavy') {
    o.lean = 4;
    if (isMassive) { o.arx = 24; o.ary = 2; o.alx = 14; o.aly = -4; o.slam = true; }
    else { o.rx = 18; o.ry = -15; o.kick = true; o.alx = -11; o.ary = -3; }
  } else if (pose === 'air') { o.lean = 4; o.rx = 16; o.ry = -9; o.ly = -4; o.kick = true; }
  else if (pose === 'special' || pose === 'super') {
    o.lean = 3; o.arx = isMassive ? 22 : 16; o.alx = isMassive ? 15 : 10; o.ary = -1; o.aly = -1; o.blast = true;
  } else if (pose === 'block') { o.lean = -1; o.arx = 8; o.ary = -5; o.alx = 5; o.aly = -6; o.block = true; }
  else if (pose === 'hit') { o.lean = -4; o.alx = -11; o.aly = -3; o.arx = 2; o.ary = -5; }
  else if (pose === 'ko') { o.ko = true; }
  else if (pose === 'victory') { o.victory = true; o.aly = -12; o.ary = -12; o.alx = -9; o.arx = 9; }
  return o;
}

function buildHumanSprite(style, pose, superForm) {
  const s = createPixelSurface(48, 56);
  const p = PALETTES[style];
  const o = getPoseOffsets(pose, false);

  if (o.ko) {
    // Fallen KO pose
    const bodyCol = style === 'salsicha' ? p.shirt : style === 'naruto' ? p.jacket : p.gi;
    const legCol = style === 'salsicha' ? p.pants : style === 'naruto' ? p.jacket : p.gi;
    s.rect(6, 44, 16, 6, legCol[1]);
    s.rect(6, 47, 16, 3, legCol[0]);
    s.rect(20, 41, 14, 9, bodyCol[1]);
    s.rect(20, 46, 14, 4, bodyCol[0]);
    s.rect(33, 40, 8, 9, p.skin[1]);
    s.rect(35, 38, 8, 4, (style === 'goku' && superForm ? p.superHair : p.hair)[1]);
    s.rect(3, 44, 4, 6, style === 'salsicha' ? p.shoes[1] : style === 'goku' ? p.blue[1] : p.dark[1]);
    applyPixelOutline(s.canvas);
    return s.canvas;
  }

  const cx = 22;
  const footY = 53;
  const hipY = 34 + o.crouch + o.bob;
  const shY = (style === 'salsicha' ? 19 : 21) + o.crouch + o.bob;
  const hx = cx + o.lean;
  const hy = shY - 10;

  const hair = style === 'goku' && superForm ? p.superHair : p.hair;
  const top = style === 'salsicha' ? p.shirt : style === 'naruto' ? p.jacket : p.gi;
  const pants = style === 'salsicha' ? p.pants : style === 'naruto' ? p.jacket : p.gi;
  const boot = style === 'salsicha' ? p.shoes : style === 'goku' ? p.blue : p.dark;
  const eyeCol = superForm ? p.superEye : p.eye;

  // Back leg
  const blX = cx + o.lx;
  const blY = footY + o.ly;
  s.limb(cx - 2, hipY, blX, blY - 3, style === 'salsicha' ? 2 : 3, pants[0], pants[0]);
  s.rect(blX - 3, blY - 2, 7, 3, boot[0]);

  // Back arm
  const backArmCol = style === 'naruto' ? p.dark : style === 'salsicha' ? p.shirt : p.skin;
  s.limb(hx - 4, shY + 2, hx + o.alx, shY + 8 + o.aly, 2, backArmCol[0], backArmCol[0]);
  s.rect(hx + o.alx - 1, shY + 7 + o.aly, 4, 4, p.skin[0]);

  // Front leg
  const flX = cx + o.rx;
  const flY = footY + o.ry;
  s.limb(cx + 2, hipY, flX, flY - 3, style === 'salsicha' ? 2 : 3, pants[1], pants[0], pants[2]);
  if (style === 'naruto') {
    s.rect(Math.round((cx + 2 + flX) * 0.5) - 2, Math.round((hipY + flY) * 0.5) - 3, 5, 4, p.band[1]);
    s.px(Math.round((cx + 2 + flX) * 0.5) + 1, Math.round((hipY + flY) * 0.5) - 2, p.dark[1]);
  }
  // Footwear
  s.rect(flX - 3, flY - 3, 8, 4, boot[1]);
  s.rect(flX - 3, flY, 8, 1, boot[0]);
  if (style === 'goku') {
    s.rect(flX - 1, flY - 3, 2, 4, p.gold[1]);
  } else if (style === 'naruto') {
    s.rect(flX + 2, flY - 1, 3, 2, p.skin[1]);
  } else {
    s.rect(flX - 3, flY, 8, 1, '#94a3b8');
  }

  // Torso (3-tone cel shading)
  const tw = style === 'salsicha' ? 9 : 11;
  s.rect(hx - Math.floor(tw / 2), shY, tw, hipY - shY + 2, top[1]);
  s.rect(hx - Math.floor(tw / 2), shY, 3, hipY - shY + 2, top[0]);
  s.rect(hx + Math.floor(tw / 2) - 2, shY, 2, hipY - shY - 2, top[2]);

  if (style === 'goku') {
    // Blue undershirt V-neck + belt sash + trailing tails
    s.tri(hx - 3, shY, hx + 4, shY, hx + 1, shY + 7, p.blue[1]);
    s.px(hx + 2, shY + 1, p.blue[2]);
    s.rect(hx - 6, hipY - 2, 12, 3, p.blue[1]);
    s.rect(hx - 6, hipY, 12, 1, p.blue[0]);
    const tailShift = o.lean > 0 ? -3 : 0;
    s.rect(hx - 1 + tailShift, hipY + 1, 2, 5, p.blue[1]);
    s.rect(hx - 3 + tailShift, hipY + 3, 2, 4, p.blue[0]);
  } else if (style === 'naruto') {
    // Black shinobi shoulder yoke + high collar + zipper
    s.rect(hx - 5, shY - 2, 11, 6, p.dark[1]);
    s.rect(hx - 5, shY - 2, 3, 6, p.dark[0]);
    s.rect(hx + 1, shY - 1, 1, hipY - shY + 2, '#f8fafc');
    s.rect(hx - 4, shY + 5, 2, 2, p.dark[2]);
  } else {
    // Salsicha baggy green V-neck tee + drape shadow
    s.tri(hx - 2, shY, hx + 3, shY, hx + 1, shY + 4, p.skin[1]);
    s.rect(hx - 5, hipY - 1, 11, 3, p.shirt[1]);
    s.rect(hx - 3, shY + 5, 1, hipY - shY - 5, p.shirt[0]);
  }

  // Head (sculpted jaw + expressive eye + mouth)
  s.rect(hx - 4, hy + 1, 9, 9, p.skin[1]);
  s.rect(hx - 4, hy + 2, 2, 8, p.skin[0]);
  s.rect(hx + 3, hy + 1, 2, 5, p.skin[2]);
  s.rect(hx - 3, hy + 9, 7, 1, p.skin[0]);
  // Eye + brow
  s.rect(hx + 1, hy + 4, 3, 2, '#ffffff');
  s.px(hx + 3, hy + 4, eyeCol);
  s.px(hx + 3, hy + 5, eyeCol);
  s.rect(hx + 0, hy + 3, 4, 1, hair[0]);
  // Character face details
  if (style === 'naruto') {
    s.px(hx + 1, hy + 7, '#78350f');
    s.px(hx + 3, hy + 7, '#78350f');
    s.px(hx + 1, hy + 8, '#78350f');
  } else if (style === 'salsicha') {
    // Goatee + smirk
    s.rect(hx + 2, hy + 9, 2, 2, p.hair[1]);
    s.px(hx + 4, hy + 10, p.hair[0]);
    s.rect(hx + 1, hy + 7, 3, 1, '#5a2d1b');
  } else if (o.punch || o.kick || o.blast) {
    s.rect(hx + 1, hy + 7, 3, 2, '#7f1d1d');
    s.px(hx + 2, hy + 7, '#f8fafc');
  } else {
    s.rect(hx + 1, hy + 7, 3, 1, '#7c3f2c');
  }

  // Sculpted Hair + Headband
  if (style === 'goku') {
    s.tri(hx - 4, hy + 2, hx - 12, hy + 1, hx - 4, hy - 2, hair[1]);
    s.tri(hx - 4, hy - 1, hx - 11, hy - 6, hx - 2, hy - 4, hair[1]);
    s.tri(hx - 2, hy - 2, hx + 1, hy - 11, hx + 4, hy - 2, hair[1]);
    s.tri(hx + 2, hy - 2, hx + 10, hy - 7, hx + 7, hy + 1, hair[1]);
    s.tri(hx + 4, hy, hx + 11, hy - 1, hx + 6, hy + 3, hair[2]);
    // Hair shade + front bangs
    s.rect(hx - 4, hy - 3, 3, 4, hair[0]);
    s.px(hx + 2, hy + 1, hair[1]);
    s.px(hx + 4, hy + 2, hair[2]);
  } else if (style === 'naruto') {
    // Trailing Konoha headband ribbons
    const wind = o.lean >= 2 ? -3 : 0;
    s.rect(hx - 11 + wind, hy + 1, 7, 2, p.ribbon[1]);
    s.rect(hx - 14 + wind, hy + 3, 6, 2, p.ribbon[0]);
    // Blonde spikes
    s.tri(hx - 5, hy, hx - 9, hy - 6, hx - 1, hy - 3, hair[1]);
    s.tri(hx - 1, hy - 2, hx + 1, hy - 9, hx + 4, hy - 2, hair[1]);
    s.tri(hx + 3, hy - 2, hx + 9, hy - 6, hx + 6, hy + 1, hair[2]);
    s.rect(hx - 4, hy - 1, 9, 2, hair[1]);
    // Metallic forehead protector
    s.rect(hx - 5, hy, 11, 3, p.dark[1]);
    s.rect(hx, hy, 6, 3, p.metal[1]);
    s.rect(hx, hy, 6, 1, p.metal[2]);
    s.px(hx + 3, hy + 1, '#334155');
  } else {
    // Salsicha shaggy brown hair
    s.rect(hx - 6, hy - 2, 12, 4, hair[1]);
    s.tri(hx - 6, hy, hx - 9, hy + 3, hx - 4, hy + 4, hair[0]);
    s.tri(hx + 4, hy - 2, hx + 9, hy + 1, hx + 5, hy + 2, hair[2]);
    s.rect(hx - 5, hy - 3, 8, 2, hair[2]);
  }

  // Front arm
  const frontArmCol = style === 'naruto' ? p.jacket : style === 'salsicha' ? p.shirt : p.skin;
  const fHandX = hx + o.arx;
  const fHandY = shY + 6 + o.ary;
  s.limb(hx + 3, shY + 2, fHandX - 2, fHandY, 2, frontArmCol[1], frontArmCol[0], frontArmCol[2]);
  if (style === 'goku') {
    s.rect(fHandX - 4, fHandY - 2, 3, 4, p.blue[1]);
  }
  s.rect(fHandX - 2, fHandY - 2, 5, 5, p.skin[1]);
  s.px(fHandX + 2, fHandY - 2, p.skin[2]);

  // Attack smear accent pixels
  if (o.punch) {
    s.rect(fHandX + 2, fHandY - 2, 4, 2, '#fef08a');
    s.px(fHandX + 5, fHandY - 1, '#ffffff');
  } else if (o.kick) {
    s.rect(flX + 2, flY - 5, 5, 2, '#7dd3fc');
    s.px(flX + 6, flY - 4, '#ffffff');
  }

  applyPixelOutline(s.canvas);
  return s.canvas;
}

function buildHulkSprite(pose, superForm) {
  const s = createPixelSurface(64, 64);
  const p = PALETTES.hulk;
  const o = getPoseOffsets(pose, true);

  if (o.ko) {
    s.rect(6, 48, 20, 10, p.pants[1]);
    s.rect(22, 44, 22, 13, p.skin[1]);
    s.rect(22, 52, 22, 5, p.skin[0]);
    s.rect(42, 43, 12, 11, p.skin[1]);
    s.rect(44, 41, 10, 4, p.hair[1]);
    applyPixelOutline(s.canvas);
    return s.canvas;
  }

  const cx = 30;
  const footY = 61;
  const hipY = 39 + o.crouch + o.bob;
  const shY = 19 + o.crouch + o.bob;
  const hx = cx + 4 + o.lean;
  const hy = shY - 6;
  const eyeCol = superForm ? p.superEye : p.eye;

  // Back leg
  const blX = cx + o.lx;
  s.limb(cx - 5, hipY, blX, footY - 4, 5, p.skin[0], p.skin[0]);
  s.rect(blX - 6, hipY - 2, 12, 11, p.pants[0]);
  s.rect(blX - 5, footY - 3, 11, 4, p.skin[0]);

  // Back massive arm
  s.limb(cx - 10, shY + 4, cx + o.alx - 4, shY + 14 + o.aly, 5, p.skin[0], p.skin[0]);
  s.rect(cx + o.alx - 8, shY + 12 + o.aly, 9, 9, p.skin[0]);

  // Front massive leg
  const flX = cx + o.rx;
  s.limb(cx + 5, hipY, flX, footY - 4, 5, p.skin[1], p.skin[0], p.skin[2]);
  s.rect(flX - 5, footY - 4, 12, 5, p.skin[1]);
  s.rect(flX - 5, footY - 1, 12, 2, p.skin[0]);

  // Massive hunched torso + towering trapezius
  s.tri(cx - 15, shY + 4, cx, shY - 10, cx + 16, shY + 4, p.skin[1]);
  s.rect(cx - 14, shY + 1, 29, hipY - shY, p.skin[1]);
  s.rect(cx - 14, shY + 1, 6, hipY - shY, p.skin[0]);
  s.rect(cx + 8, shY + 2, 6, hipY - shY - 6, p.skin[2]);
  // Pectorals & ab muscles
  s.rect(cx - 10, shY + 9, 21, 2, p.skin[0]);
  s.rect(cx + 1, shY + 4, 2, 15, p.skin[0]);
  s.rect(cx - 5, shY + 14, 12, 1, p.skin[0]);

  // Torn jagged purple shorts
  s.rect(cx - 13, hipY - 3, 27, 11, p.pants[1]);
  s.rect(cx - 13, hipY - 3, 6, 11, p.pants[0]);
  s.rect(cx + 8, hipY - 3, 6, 8, p.pants[2]);
  // Jagged hem tears
  s.tri(cx - 11, hipY + 7, cx - 7, hipY + 13, cx - 3, hipY + 7, p.pants[0]);
  s.tri(cx + 2, hipY + 7, cx + 7, hipY + 14, cx + 12, hipY + 7, p.pants[1]);

  // Square angry Hulk head
  s.rect(hx - 6, hy, 13, 12, p.skin[1]);
  s.rect(hx - 6, hy + 1, 3, 11, p.skin[0]);
  s.rect(hx + 3, hy + 1, 3, 6, p.skin[2]);
  // Shaggy dark hair
  s.rect(hx - 7, hy - 3, 15, 5, p.hair[1]);
  s.tri(hx - 7, hy - 1, hx - 10, hy - 5, hx - 3, hy - 3, p.hair[0]);
  s.tri(hx + 4, hy - 2, hx + 9, hy - 6, hx + 8, hy + 1, p.hair[2]);
  // Angry brow, glowing eyes & clenched teeth snarl
  s.rect(hx - 1, hy + 3, 7, 2, p.hair[0]);
  s.rect(hx + 2, hy + 5, 4, 2, eyeCol);
  s.rect(hx + 1, hy + 8, 6, 3, p.teeth);
  s.rect(hx + 1, hy + 9, 6, 1, '#334155');

  // Front massive arm & boulder fist
  const fx = cx + o.arx;
  const fy = shY + 13 + o.ary;
  s.limb(cx + 9, shY + 4, fx - 3, fy, 6, p.skin[1], p.skin[0], p.skin[2]);
  s.rect(fx - 5, fy - 5, 11, 10, p.skin[1]);
  s.rect(fx - 5, fy + 2, 11, 3, p.skin[0]);
  s.rect(fx - 2, fy - 5, 7, 2, p.skin[2]);

  if (o.slam) {
    s.rect(fx + 5, fy - 3, 5, 6, '#86efac');
  }

  applyPixelOutline(s.canvas);
  return s.canvas;
}

function getFighterSprite(style, pose, superForm) {
  const key = `${style}:${pose}:${superForm ? 1 : 0}`;
  if (spriteCache.has(key)) return spriteCache.get(key);
  const canvas = style === 'hulk'
    ? buildHulkSprite(pose, superForm)
    : buildHumanSprite(style, pose, superForm);
  spriteCache.set(key, canvas);
  return canvas;
}

/**
 * Desenha o sprite pixel art 16-bit do lutador (com flash branco de 2 frames e smear arcs pixelados)
 */
export function drawCharacterArt(ctx, def, poseCtx = {}) {
  const {
    state = 'IDLE',
    animTime = 0,
    facing = 1,
    tintColor = null,
    superForm = false,
  } = poseCtx;

  const style = def.visual.style;
  const pose = mapPose(state, animTime);
  const sprite = getFighterSprite(style, pose, superForm);

  // Pixel-grid scale relative to world units (base fighters ~126u tall, Hulk ~155u)
  const pxScale = style === 'hulk' ? 2.65 : 2.55;
  const dw = Math.round(sprite.width * pxScale);
  const dh = Math.round(sprite.height * pxScale);
  const anchorY = sprite.height - 3;
  const dx = Math.round(-dw * 0.5);
  const dy = Math.round(-anchorY * pxScale);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.scale(facing, 1);
  drawPixelCanvasTinted(ctx, sprite, 0, 0, sprite.width, sprite.height, dx, dy, dw, dh, tintColor);

  // Stepped pixel smear arcs on attacks
  if (!tintColor && (state === 'ATTACK_LIGHT' || state === 'ATTACK_HEAVY' || state === 'ATTACK_AIR')) {
    const col = state === 'ATTACK_LIGHT' ? def.accentColor : def.auraColor;
    const baseY = state === 'ATTACK_AIR' ? -52 : -82;
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.85;
    for (let i = 0; i < 6; i++) {
      const a = -0.8 + i * 0.28;
      const rx = Math.round(24 + Math.cos(a) * (state === 'ATTACK_LIGHT' ? 38 : 54));
      const ry = Math.round(baseY + Math.sin(a) * (state === 'ATTACK_LIGHT' ? 28 : 40));
      ctx.fillRect(rx, ry, 8, 8);
      if (i >= 2 && i <= 4) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(rx + 2, ry + 2, 4, 4);
        ctx.fillStyle = col;
      }
    }
  }
  ctx.restore();
}

/**
 * Carga pixel art do Kamehameha
 */
export function drawKamehamehaCharge(ctx, x, y, r, time) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const b = Math.max(4, Math.round(r * 0.4));
  const pulse = Math.floor(time * 24) % 2;
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(x - b * 3, y - b * 3, b * 6, b * 6);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(x - b * (2 + pulse * 0.5), y - b * 2, b * (4 + pulse), b * 4);
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(x - b, y - b, b * 2, b * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - b * 0.5, y - b * 0.5, b, b);
  ctx.restore();
}

/**
 * Orbe Rasengan pixel art giratório
 */
export function drawRasenganOrb(ctx, x, y, r, time) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const b = Math.max(4, Math.round(r * 0.36));
  const f = Math.floor(time * 20) % 4;
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(x - b * 3, y - b * 2, b * 6, b * 4);
  ctx.fillRect(x - b * 2, y - b * 3, b * 4, b * 6);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(x - b * 2, y - b * 2, b * 4, b * 4);
  ctx.fillStyle = '#e0f2fe';
  const offsets = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
  const [ox, oy] = offsets[f];
  ctx.fillRect(x + ox * b, y + oy * b, b, b);
  ctx.fillRect(x - ox * b, y - oy * b, b, b);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - b, y - b, b * 2, b * 2);
  ctx.restore();
}

/**
 * Retrato 16-bit (prioriza `assets/sprites/<id>/portrait.png` se registrado no manifest)
 */
export function drawFighterPortrait(ctx, def, time = 0, facing = 1) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);

  // Stepped 16-bit pixel backdrop (drawn behind both PNG and fallback portraits)
  ctx.fillStyle = '#070a14';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#101829';
  ctx.fillRect(4, 4, w - 8, h - 8);
  ctx.fillStyle = `${def.auraColor}38`;
  ctx.fillRect(10, 14, w - 20, h - 24);
  ctx.fillStyle = `${def.auraColor}44`;
  ctx.fillRect(20, 26, w - 40, h - 42);

  // Diagonal pixel speed bands
  ctx.fillStyle = `${def.accentColor}33`;
  const shift = Math.floor(time * 24) % 16;
  for (let i = -h; i < w + h; i += 16) {
    for (let y = 0; y < h; y += 4) {
      const px = Math.floor(i + shift - y * 0.4);
      if (px >= 2 && px < w - 4) ctx.fillRect(px, y, 2, 4);
    }
  }

  // External transparent PNG portrait hook
  const extPortrait = spriteLoader.getPortrait(def.id);
  if (extPortrait) {
    const pw = extPortrait.naturalWidth || extPortrait.width;
    const ph = extPortrait.naturalHeight || extPortrait.height;
    const scale = Math.min((w - 6) / pw, (h - 6) / ph);
    const dw = Math.round(pw * scale);
    const dh = Math.round(ph * scale);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(w * 0.5), h - 2);
    ctx.scale(facing, 1);
    ctx.drawImage(extPortrait, Math.round(-dw * 0.5), -dh, dw, dh);
    ctx.restore();
    ctx.strokeStyle = def.accentColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);
    ctx.strokeStyle = '#ffffff44';
    ctx.strokeRect(3, 3, w - 6, h - 6);
    return;
  }

  // Blit zoomed pixel-art fighter fallback
  const sprite = getFighterSprite(def.visual.style, 'idle_0', def.id === 'salsicha');
  const scale = def.id === 'hulk' ? 1.55 : 1.85;
  const dw = Math.round(sprite.width * scale);
  const dh = Math.round(sprite.height * scale);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(w * 0.5), Math.round(h + 4));
  ctx.scale(facing, 1);
  ctx.drawImage(sprite, Math.round(-dw * 0.5), Math.round(-dh), dw, dh);
  ctx.restore();

  // Crisp beveled pixel border
  ctx.strokeStyle = def.accentColor;
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, w - 2, h - 2);
  ctx.strokeStyle = '#ffffff44';
  ctx.strokeRect(3, 3, w - 6, h - 6);
}

/**
 * Dr. Doom em Pixel Art 16-bit (`64×72`, 3 quadros de capa esvoaçante)
 */
function buildDrDoomSprite(frame) {
  const s = createPixelSurface(64, 72);
  const sway = frame === 0 ? 0 : frame === 1 ? -2 : 2;
  const lift = frame === 1 ? -1 : 1;

  // Flowing heavy emerald cloak
  s.tri(18, 18, 4 + sway, 68, 32, 66, '#052e16');
  s.tri(46, 18, 60 - sway, 68, 32, 66, '#14532d');
  s.rect(16, 20, 32, 44, '#14532d');
  s.rect(16, 20, 10, 44, '#052e16');
  s.rect(42, 22, 5, 36, '#22c55e');

  // Steel armored torso + green Latverian tunic
  s.rect(20, 20, 24, 24, '#64748b');
  s.rect(20, 20, 6, 24, '#334155');
  s.rect(39, 20, 5, 18, '#cbd5e1');
  s.rect(25, 21, 14, 42, '#16a34a');
  s.rect(25, 21, 4, 42, '#14532d');
  s.rect(36, 21, 3, 36, '#4ade80');

  // Gold belt + twin cloak clasps + chain
  s.rect(23, 39, 18, 4, '#78350f');
  s.rect(29, 38, 6, 6, '#facc15');
  s.rect(19, 20, 5, 5, '#facc15');
  s.rect(40, 20, 5, 5, '#facc15');
  s.rect(24, 24, 16, 2, '#eab308');

  // Raised armored arms & gauntlets
  s.limb(19, 23, 9, 11 + lift, 4, '#64748b', '#334155', '#cbd5e1');
  s.rect(6, 7 + lift, 7, 7, '#94a3b8');
  s.limb(45, 23, 55, 11 - lift, 4, '#64748b', '#334155', '#cbd5e1');
  s.rect(51, 7 - lift, 7, 7, '#94a3b8');

  // Glowing arcane emerald energy in palms
  s.rect(5, 2 + lift, 8, 6, '#22c55e');
  s.rect(7, 3 + lift, 4, 4, '#86efac');
  s.rect(8, 4 + lift, 2, 2, '#ffffff');
  s.rect(51, 2 - lift, 8, 6, '#22c55e');
  s.rect(53, 3 - lift, 4, 4, '#86efac');
  s.rect(54, 4 - lift, 2, 2, '#ffffff');

  // Deep pointed emerald hood
  s.tri(20, 20, 32, 2, 44, 20, '#15803d');
  s.rect(22, 10, 20, 12, '#15803d');
  s.rect(22, 10, 5, 12, '#052e16');
  s.rect(25, 10, 14, 12, '#04140b');

  // Beveled steel mask + glowing emerald pixel eyes
  s.rect(27, 11, 10, 11, '#94a3b8');
  s.rect(27, 11, 3, 11, '#475569');
  s.rect(34, 11, 3, 7, '#e2e8f0');
  // Breathing grille
  s.px(29, 19, '#090d16');
  s.px(31, 19, '#090d16');
  s.px(33, 19, '#090d16');
  s.px(35, 19, '#090d16');
  // Piercing green eyes
  s.rect(28, 14, 3, 2, '#4ade80');
  s.px(29, 14, '#ffffff');
  s.rect(33, 14, 3, 2, '#4ade80');
  s.px(34, 14, '#ffffff');

  applyPixelOutline(s.canvas);
  return s.canvas;
}

export function drawDrDoomArt(ctx, cx, baseY, scale, t) {
  const frame = Math.floor(t * 4) % 3;
  const key = `doom:${frame}`;
  let sprite = spriteCache.get(key);
  if (!sprite) {
    sprite = buildDrDoomSprite(frame);
    spriteCache.set(key, sprite);
  }
  const dw = Math.round(sprite.width * scale);
  const dh = Math.round(sprite.height * scale);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite, Math.round(cx - dw * 0.5), Math.round(baseY - dh), dw, dh);
  ctx.restore();
}
