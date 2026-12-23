/**
 * MUGEN: BATTLEWORLD — Plug-and-Play PNG Sprite Loader (v0.4.0-beta)
 *
 * Prioridade de renderização:
 *   1. `sheet.png` + `meta.json` (sprite sheet multi-frame opcional)
 *   2. `idle.png` (sprite único com animação procedural estilo arcade)
 *   3. Fallback pixel art procedural (`engine/charArt.js`)
 *
 * Lê `assets/sprites/manifest.json` para carregar apenas arquivos registrados (zero 404s).
 */

const STATE_TO_ANIM = {
  IDLE: 'idle',
  VICTORY: 'idle',
  CHARGE: 'idle',
  WALK_F: 'walk',
  WALK_B: 'walk',
  DASH_F: 'walk',
  DASH_B: 'walk',
  JUMP: 'jump',
  ATTACK_AIR: 'jump',
  CROUCH: 'crouch',
  ATTACK_LIGHT: 'light',
  ATTACK_MEDIUM: 'heavy',
  ATTACK_HEAVY: 'heavy',
  ATTACK_SPECIAL: 'special',
  ATTACK_SUPER: 'super',
  BLOCK_STAND: 'block',
  BLOCK_CROUCH: 'block',
  HITSTUN: 'hit',
  KNOCKDOWN: 'ko',
  GETUP: 'ko',
  DEFEAT: 'ko',
};

let scratchCanvas = null;
let scratchCtx = null;

function ensureScratch(w, h) {
  if (!scratchCanvas) {
    scratchCanvas = document.createElement('canvas');
    scratchCtx = scratchCanvas.getContext('2d');
  }
  const cw = Math.max(1, Math.ceil(w));
  const ch = Math.max(1, Math.ceil(h));
  if (scratchCanvas.width < cw) scratchCanvas.width = cw;
  if (scratchCanvas.height < ch) scratchCanvas.height = ch;
  scratchCtx.imageSmoothingEnabled = false;
  return { canvas: scratchCanvas, ctx: scratchCtx };
}

/**
 * Desenha um canvas/imagem pixel art tingido (flash branco de 2 frames no impacto
 * ou pós-imagem colorida) preservando bordas pixeladas via `source-atop`.
 */
export function drawPixelCanvasTinted(ctx, src, sx, sy, sw, sh, dx, dy, dw, dh, tintColor) {
  ctx.imageSmoothingEnabled = false;
  if (!tintColor) {
    ctx.drawImage(src, sx, sy, sw, sh, dx, dy, dw, dh);
    return;
  }
  const { canvas: sc, ctx: sctx } = ensureScratch(sw, sh);
  sctx.save();
  sctx.globalCompositeOperation = 'source-over';
  sctx.clearRect(0, 0, sw, sh);
  sctx.imageSmoothingEnabled = false;
  sctx.drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh);
  sctx.globalCompositeOperation = 'source-atop';
  sctx.fillStyle = tintColor;
  sctx.fillRect(0, 0, sw, sh);
  sctx.restore();

  ctx.drawImage(sc, 0, 0, sw, sh, dx, dy, dw, dh);
}

const STATE_TO_MOTION_TRACK = {
  IDLE: 'idle',
  VICTORY: 'idle',
  CHARGE: 'idle',
  WALK_F: 'walk',
  WALK_B: 'walkBack',
  DASH_F: 'walk',
  DASH_B: 'walkBack',
  CROUCH: 'crouch',
  JUMP: 'jump',
  ATTACK_AIR: 'jump',
  ATTACK_LIGHT: 'light',
  ATTACK_MEDIUM: 'medium',
  ATTACK_HEAVY: 'heavy',
  ATTACK_SPECIAL: 'special',
  ATTACK_SUPER: 'super',
  BLOCK_STAND: 'block',
  BLOCK_CROUCH: 'block',
  HITSTUN: 'hit',
  KNOCKDOWN: 'ko',
  GETUP: 'ko',
  DEFEAT: 'ko',
};

export function mapStateToAnim(state) {
  return STATE_TO_ANIM[state] || 'idle';
}

export class SpriteLoader {
  constructor() {
    this.manifestLoaded = false;
    this.registered = new Map(); // id -> { idle, portrait, sheet, meta }
    this.idles = new Map();      // id -> HTMLImageElement
    this.sheets = new Map();     // id -> { image, meta, ready }
    this.portraits = new Map();  // id -> HTMLImageElement
    this.cutscenes = new Map();  // id -> HTMLImageElement
    this.cutsceneLayers = new Map(); // "id:layer" -> HTMLImageElement
    this.planets = new Map();    // id -> HTMLImageElement
    this.planetsRegistered = 0;
    this.motionProfile = null;
    this.motionProfileLoaded = false;
    this.initPromise = null;
  }

  init() {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this._loadManifest();
    return this.initPromise;
  }

  async _loadManifest() {
    try {
      const res = await fetch('./assets/sprites/manifest.json', { cache: 'no-cache' });
      if (!res.ok) {
        this.manifestLoaded = false;
        return;
      }
      const data = await res.json();
      this.manifestLoaded = true;
      const fighters = data && data.fighters && typeof data.fighters === 'object' ? data.fighters : {};
      const tasks = [];
      for (const [id, entry] of Object.entries(fighters)) {
        if (!entry || typeof entry !== 'object') continue;
        this.registered.set(id, entry);
        if (entry.idle) tasks.push(this._loadImage(this.idles, id, `./assets/sprites/${id}/idle.png`));
        if (entry.portrait) tasks.push(this._loadImage(this.portraits, id, `./assets/sprites/${id}/portrait.png`));
        if (entry.cutscene) tasks.push(this._loadImage(this.cutscenes, id, `./assets/sprites/${id}/cutscene.png`));
        if (entry.cutsceneLayers && typeof entry.cutsceneLayers === 'object') {
          for (const [layerName, file] of Object.entries(entry.cutsceneLayers)) {
            if (typeof file === 'string' && file.length > 0) {
              tasks.push(this._loadImage(this.cutsceneLayers, `${id}:${layerName}`, `./assets/sprites/${id}/${file}`));
            }
          }
        }
        if (entry.sheet && entry.meta) tasks.push(this._loadSheetAndMeta(id));
      }
      const planets = data && data.planets && typeof data.planets === 'object' ? data.planets : {};
      const planetEntries = Object.entries(planets).filter(([, file]) => typeof file === 'string' && file.length > 0);
      this.planetsRegistered = planetEntries.length;
      for (const [key, file] of planetEntries) {
        tasks.push(this._loadImage(this.planets, key, `./assets/sprites/planets/${file}`));
      }
      tasks.push(this._loadMotionProfile());
      await Promise.allSettled(tasks);
    } catch {
      this.manifestLoaded = false;
    }
  }

  async _loadMotionProfile() {
    try {
      const res = await fetch('./assets/sprites/_templates/motion_profile.json', { cache: 'no-cache' });
      if (!res.ok) return false;
      const profile = await res.json();
      if (profile && profile.animations && typeof profile.animations === 'object') {
        this.motionProfile = profile;
        this.motionProfileLoaded = true;
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  _sampleMotionProfile(state, animTime, stateFrame = 0, agility = 1.0) {
    if (!this.motionProfile || !this.motionProfile.animations) return null;
    const trackKey = STATE_TO_MOTION_TRACK[state];
    if (!trackKey) return null;
    const track = this.motionProfile.animations[trackKey];
    if (!track || !Array.isArray(track.frames) || track.frames.length === 0) return null;

    const frames = track.frames;
    const n = frames.length;
    if (n === 1) return frames[0];

    let totalDur = 0;
    for (let i = 0; i < n; i++) totalDur += Math.max(1, frames[i].duration || 6);

    const fps = this.motionProfile.fps || 60;
    const isLoop = Boolean(track.loop);
    let cursor;
    if (isLoop) {
      cursor = (animTime * fps * agility) % totalDur;
    } else {
      cursor = Math.max(0, Math.min(totalDur - 0.001, stateFrame));
    }

    let acc = 0;
    let idx = 0;
    for (let i = 0; i < n; i++) {
      const d = Math.max(1, frames[i].duration || 6);
      if (cursor < acc + d || i === n - 1) {
        idx = i;
        break;
      }
      acc += d;
    }

    const curr = frames[idx];
    const currDur = Math.max(1, curr.duration || 6);
    const localT = Math.max(0, Math.min(1, (cursor - acc) / currDur));
    const nextIdx = isLoop ? (idx + 1) % n : Math.min(n - 1, idx + 1);
    const next = frames[nextIdx];

    return {
      offsetX: curr.offsetX + (next.offsetX - curr.offsetX) * localT,
      offsetY: curr.offsetY + (next.offsetY - curr.offsetY) * localT,
      scaleX: curr.scaleX + (next.scaleX - curr.scaleX) * localT,
      scaleY: curr.scaleY + (next.scaleY - curr.scaleY) * localT,
      lean: curr.lean + (next.lean - curr.lean) * localT,
    };
  }

  registerInline(def) {
    if (!def || !def.spriteSheet || !def.spriteSheet.url) return;
    if (this.sheets.has(def.id)) return;
    const ss = def.spriteSheet;
    const img = new Image();
    const record = {
      image: img,
      meta: {
        frameW: ss.frameWidth || 64,
        frameH: ss.frameHeight || 64,
        anchorY: ss.anchorY || ss.frameHeight || 64,
        scale: ss.scale || 2.4,
        animations: ss.animations || {},
      },
      ready: false,
    };
    img.onload = () => {
      record.ready = true;
    };
    img.onerror = () => {
      record.ready = false;
    };
    img.src = ss.url;
    this.sheets.set(def.id, record);
  }

  _loadImage(map, id, url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        map.set(id, img);
        resolve(true);
      };
      img.onerror = () => resolve(false);
      img.src = url;
    });
  }

  async _loadSheetAndMeta(id) {
    try {
      const metaRes = await fetch(`./assets/sprites/${id}/meta.json`, { cache: 'no-cache' });
      if (!metaRes.ok) return false;
      const meta = await metaRes.json();
      return await new Promise((resolve) => {
        const img = new Image();
        const rec = { image: img, meta, ready: false };
        img.onload = () => {
          rec.ready = true;
          this.sheets.set(id, rec);
          resolve(true);
        };
        img.onerror = () => resolve(false);
        img.src = `./assets/sprites/${id}/sheet.png`;
      });
    } catch {
      return false;
    }
  }

  getPortrait(fighterId) {
    return this.portraits.get(fighterId) || null;
  }

  getCutscene(fighterId) {
    return this.cutscenes.get(fighterId) || null;
  }

  getCutsceneLayer(fighterId, layerName) {
    return this.cutsceneLayers.get(`${fighterId}:${layerName}`) || null;
  }

  getPlanet(planetId) {
    return this.planets.get(planetId) || null;
  }

  getIdle(fighterId) {
    return this.idles.get(fighterId) || null;
  }

  hasSheet(fighterId) {
    const rec = this.sheets.get(fighterId);
    return Boolean(rec && rec.ready);
  }

  /**
   * Desenha um frame da sprite sheet externa multi-frame (se carregada).
   */
  drawSheetFrame(ctx, fighterId, state, animTime, stateFrame = 0, opts = {}) {
    const rec = this.sheets.get(fighterId);
    if (!rec || !rec.ready || !rec.meta) return false;

    const { facing = 1, tintColor = null, scaleMult = 1 } = opts;
    const meta = rec.meta;
    const grid = Array.isArray(meta.grid) && meta.grid.length === 2 ? meta.grid : null;
    const cols = grid ? Math.max(1, grid[0]) : 0;
    const rows = grid ? Math.max(1, grid[1]) : 0;
    const fw = grid && rec.image.naturalWidth ? Math.floor(rec.image.naturalWidth / cols) : (meta.frameW || 64);
    const fh = grid && rec.image.naturalHeight ? Math.floor(rec.image.naturalHeight / rows) : (meta.frameH || 64);
    const anchorY = typeof meta.anchorY === 'number' ? meta.anchorY : fh;
    const drawScale = (meta.scale || 2.4) * scaleMult;

    const animKey = mapStateToAnim(state);
    const anim =
      (meta.animations && (meta.animations[animKey] || meta.animations.idle)) ||
      { row: 0, frames: 1, fps: 8, loop: true };

    const frameList = Array.isArray(anim.frames) ? anim.frames : null;
    const count = frameList ? Math.max(1, frameList.length) : Math.max(1, anim.frames || 1);
    const fps = anim.fps || 8;
    const isAttack =
      state === 'ATTACK_LIGHT' ||
      state === 'ATTACK_MEDIUM' ||
      state === 'ATTACK_HEAVY' ||
      state === 'ATTACK_SPECIAL' ||
      state === 'ATTACK_SUPER' ||
      state === 'HITSTUN' ||
      state === 'KNOCKDOWN';

    const rawFrame = isAttack
      ? Math.floor((stateFrame / 60) * fps)
      : Math.floor(animTime * fps);
    const frameIndex = anim.loop === false ? Math.min(count - 1, Math.max(0, rawFrame)) : Math.abs(rawFrame) % count;

    let sx;
    let sy;
    if (grid && frameList) {
      const cellIdx = frameList[frameIndex] || 0;
      sx = (cellIdx % cols) * fw;
      sy = Math.floor(cellIdx / cols) * fh;
    } else {
      sx = frameIndex * fw;
      sy = (anim.row || 0) * fh;
    }
    const dw = Math.round(fw * drawScale);
    const dh = Math.round(fh * drawScale);
    const dx = Math.round(-dw * 0.5);
    const dy = Math.round(-anchorY * drawScale);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.scale(facing, 1);
    drawPixelCanvasTinted(ctx, rec.image, sx, sy, fw, fh, dx, dy, dw, dh, tintColor);
    ctx.restore();
    return true;
  }

  /**
   * Desenha `idle.png` (sprite único) com **animação articulada por 3 fatias horizontais**
   * (Base/Pernas, Tronco/Braços, Cabeça) com sobreposição de 2px para evitar frestas,
   * mantendo `imageSmoothingEnabled = false` e pés ancorados em (0, 0).
   */
  drawIdleSprite(ctx, fighterId, state, animTime, stateFrame = 0, opts = {}) {
    const img = this.idles.get(fighterId);
    if (!img) return false;

    const {
      facing = 1,
      tintColor = null,
      targetHeight = 132,
      vy = 0,
      vx = 0,
      grounded = true,
      walkSpeed = 300,
      accentColor = '#facc15',
      auraColor = '#38bdf8',
      superAuraColor = '#fbbf24',
      move = null,
      isAntiAir = false,
      landingSquash = 0,
      chargeTimer = 0,
      blockFlashFrames = 0,
    } = opts;

    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return false;

    const baseScale = targetHeight / ih;
    const dw = Math.round(iw * baseScale);
    const dh = Math.round(ih * baseScale);

    // Character agility cadence (Sonic/Naruto/Salsicha fast, Hulk heavy)
    const agility = walkSpeed >= 330 ? 1.25 : walkSpeed <= 270 ? 0.74 : 1.0;

    // 3 overlapping horizontal source slices (2px overlap prevents any seam/gap)
    const syH = 0;
    const shH = Math.min(ih, Math.ceil(ih * 0.34) + 2);
    const syT = Math.max(0, Math.floor(ih * 0.30) - 2);
    const shT = Math.min(ih - syT, Math.ceil(ih * 0.66) - syT + 2);
    const syL = Math.max(0, Math.floor(ih * 0.62) - 2);
    const shL = ih - syL;

    // Destination vertical spans in local foot-anchored coordinates (feet at y = 0)
    const dstH = {
      dx: Math.round(-dw * 0.5),
      dy: Math.round((syH - ih) * baseScale),
      dw,
      dh: Math.round(shH * baseScale),
    };
    const dstT = {
      dx: Math.round(-dw * 0.5),
      dy: Math.round((syT - ih) * baseScale),
      dw,
      dh: Math.round(shT * baseScale),
    };
    const dstL = {
      dx: Math.round(-dw * 0.5),
      dy: Math.round((syL - ih) * baseScale),
      dw,
      dh: Math.round(shL * baseScale),
    };

    const zeroPose = () => ({ ox: 0, oy: 0, rot: 0, skewX: 0, sx: 1, sy: 1 });
    const legs = zeroPose();
    const torso = zeroPose();
    const head = zeroPose();
    let inActiveSmear = false;
    let useUnifiedBody = false;
    const unified = zeroPose();

    switch (state) {
      case 'IDLE': {
        const b = Math.sin(animTime * 4.8 * agility);
        const hLag = Math.sin((animTime - 0.14) * 4.8 * agility);
        const sway = Math.sin(animTime * 2.4 * agility);

        legs.sx = 1 - b * 0.02;
        legs.sy = 1 + b * 0.015;

        torso.oy = -Math.round(b * 3.5);
        torso.ox = sway * 1.6;
        torso.rot = sway * 0.022;
        torso.sx = 1 - b * 0.022;
        torso.sy = 1 + b * 0.032;

        head.oy = -Math.round(hLag * 4.5);
        head.ox = sway * 2.6;
        head.rot = hLag * 0.035;
        break;
      }
      case 'WALK_F': {
        const t = animTime * 12.5 * agility;
        const stride = Math.sin(t);
        const hop = Math.abs(stride);

        legs.ox = stride * 5.5;
        legs.oy = -hop * 6;
        legs.skewX = -0.1 - stride * 0.08;
        legs.sy = 0.96 + hop * 0.06;

        torso.ox = 4 + stride * 2.5;
        torso.oy = -hop * 10;
        torso.rot = 0.12 + stride * 0.035;
        torso.skewX = -0.15;

        head.ox = 7 + Math.sin(t - 0.35) * 2;
        head.oy = -Math.abs(Math.sin(t - 0.35)) * 11;
        head.rot = 0.09;
        break;
      }
      case 'WALK_B': {
        const t = animTime * 10.5 * agility;
        const stride = Math.sin(t);
        const hop = Math.abs(stride);

        legs.ox = -stride * 4.5;
        legs.oy = -hop * 4.5;
        legs.skewX = 0.08 - stride * 0.06;

        torso.ox = -3;
        torso.oy = -hop * 7;
        torso.rot = -0.09;
        torso.skewX = 0.1;

        head.ox = -5 + Math.sin(t - 0.3) * 1.5;
        head.oy = -Math.abs(Math.sin(t - 0.3)) * 8;
        head.rot = -0.06;
        break;
      }
      case 'DASH_F': {
        const pulse = Math.sin(animTime * 34);
        legs.ox = -8;
        legs.skewX = -0.28;
        legs.sx = 1.12;
        legs.sy = 0.9;

        torso.ox = 10;
        torso.oy = -4 + pulse * 2;
        torso.rot = 0.24;
        torso.skewX = -0.34;
        torso.sx = 1.14;

        head.ox = 18;
        head.oy = -3 + pulse * 2;
        head.rot = 0.18;
        head.skewX = -0.2;
        break;
      }
      case 'DASH_B': {
        legs.ox = 6;
        legs.oy = -6;
        legs.skewX = 0.22;
        legs.sx = 1.08;
        legs.sy = 0.92;

        torso.ox = -9;
        torso.oy = -8;
        torso.rot = -0.2;
        torso.skewX = 0.24;

        head.ox = -15;
        head.oy = -7;
        head.rot = -0.14;
        break;
      }
      case 'CROUCH': {
        legs.sx = 1.24;
        legs.sy = 0.64;
        legs.skewX = -0.05;

        torso.oy = Math.round(dh * 0.22);
        torso.sx = 1.16;
        torso.sy = 0.72;
        torso.rot = 0.1;
        torso.skewX = -0.1;

        head.oy = Math.round(dh * 0.31);
        head.ox = 4;
        head.rot = 0.06;
        break;
      }
      case 'CHARGE': {
        const pulse = Math.sin(animTime * 24);
        const tremor = Math.sin(animTime * 78) * 2.8;
        const swell = Math.min(0.09, chargeTimer * 0.045);

        legs.sx = 1.1 + swell * 0.6;
        legs.sy = 0.92;
        legs.ox = tremor * 0.5;

        torso.ox = tremor;
        torso.oy = -Math.abs(pulse) * 4;
        torso.sx = 1.08 + swell + pulse * 0.03;
        torso.sy = 0.96 + swell - pulse * 0.02;
        torso.rot = -0.04;

        head.ox = tremor * 1.3;
        head.oy = -Math.abs(pulse) * 6;
        head.rot = -0.07;
        break;
      }
      case 'JUMP':
      case 'ATTACK_AIR': {
        const airTilt = Math.max(-0.22, Math.min(0.28, (vx * facing) / 1400));
        if (vy < -140) {
          legs.sx = 0.86;
          legs.sy = 1.18;
          legs.ox = -3;
          torso.sx = 0.9;
          torso.sy = 1.14;
          torso.rot = airTilt * 0.8;
          head.oy = -4;
          head.rot = airTilt * 0.6;
        } else if (vy > 160) {
          legs.sx = 1.08;
          legs.sy = 0.95;
          torso.ox = 2;
          torso.rot = airTilt * 0.6 - 0.04;
          head.oy = 2;
        } else {
          // Apex tuck
          legs.oy = -8;
          legs.sy = 0.86;
          legs.sx = 1.1;
          torso.rot = airTilt;
          head.oy = 2;
        }
        if (state === 'ATTACK_AIR') {
          inActiveSmear = true;
          torso.ox += 14;
          torso.skewX = -0.22;
          torso.rot += 0.2;
          head.ox += 10;
          legs.ox += 8;
        }
        break;
      }
      case 'ATTACK_LIGHT':
      case 'ATTACK_MEDIUM':
      case 'ATTACK_HEAVY':
      case 'ATTACK_SPECIAL':
      case 'ATTACK_SUPER': {
        const startup = (move && move.startup) || (state === 'ATTACK_LIGHT' ? 4 : state === 'ATTACK_MEDIUM' ? 6 : 8);
        const active = (move && move.active) || 6;
        const recovery = (move && move.recovery) || 12;
        const f = stateFrame;

        const isHeavy = state === 'ATTACK_HEAVY';
        const isMed = state === 'ATTACK_MEDIUM';
        const isSpec = state === 'ATTACK_SPECIAL' || state === 'ATTACK_SUPER';

        if (f < startup) {
          // Phase 1: Exaggerated anticipation wind-up (legs planted, torso coils back!)
          const k = startup > 0 ? Math.min(1, f / startup) : 1;
          const pull = isHeavy ? 24 : isMed ? 18 : isSpec ? 20 : 12;

          legs.sx = 1.08;
          legs.sy = 0.94;
          legs.ox = -pull * 0.22 * k;

          torso.ox = -pull * k;
          torso.rot = (isAntiAir ? 0.12 : -0.24) * k;
          torso.skewX = 0.22 * k;
          torso.sx = 1 - 0.08 * k;
          torso.sy = isAntiAir ? 0.82 : 1 - 0.05 * k;

          head.ox = -pull * 0.65 * k;
          head.oy = isAntiAir ? 6 * k : 2 * k;
          head.rot = -0.08 * k;
        } else if (f < startup + active) {
          // Phase 2: Explosive forward strike (torso rockets ahead of legs!)
          inActiveSmear = true;
          const k = Math.min(1, (f - startup) / Math.max(1, active * 0.4));
          if (isAntiAir) {
            legs.ox = 6;
            legs.sy = 1.12;
            torso.ox = 18 + k * 8;
            torso.oy = -22 - k * 14;
            torso.rot = -0.18;
            torso.skewX = -0.22;
            torso.sy = 1.2;
            head.ox = 14 + k * 6;
            head.oy = -26 - k * 14;
            head.rot = -0.2;
          } else {
            const reach = isHeavy ? 40 : isMed ? 32 : isSpec ? 26 : 22;
            legs.ox = reach * 0.25 * (0.7 + 0.3 * k);
            legs.sx = 1.12;
            legs.skewX = -0.14;

            torso.ox = reach * (0.75 + 0.25 * k);
            torso.rot = isHeavy ? 0.28 : isMed ? 0.24 : isSpec ? 0.16 : 0.18;
            torso.skewX = isHeavy ? -0.34 : isMed ? -0.26 : -0.18;
            torso.sx = isHeavy ? 1.28 : isMed ? 1.2 : 1.15;
            torso.sy = isHeavy ? 0.86 : isMed ? 0.9 : 0.94;
            if (isSpec) torso.ox += Math.sin(animTime * 55) * 4;

            head.ox = reach * 0.68 * (0.75 + 0.25 * k);
            head.rot = isHeavy ? 0.16 : 0.12;
          }
        } else {
          // Phase 3: Elastic recovery with short overshoot
          const r = Math.min(1, (f - startup - active) / Math.max(1, recovery));
          const easeOut = 1 - r;
          const overshoot = Math.sin(r * Math.PI * 1.35) * easeOut * 5;
          const reach = isHeavy ? 26 : isMed ? 19 : 14;

          torso.ox = reach * easeOut - overshoot;
          torso.rot = (isHeavy ? 0.2 : 0.12) * easeOut;
          torso.skewX = -0.16 * easeOut;
          torso.sx = 1 + 0.1 * easeOut;
          torso.sy = 1 - 0.06 * easeOut;

          head.ox = reach * 0.65 * easeOut - overshoot * 0.6;
          head.rot = 0.08 * easeOut;
          legs.ox = reach * 0.2 * easeOut;
        }
        break;
      }
      case 'BLOCK_STAND':
      case 'BLOCK_CROUCH': {
        const recoil = stateFrame < 6 ? (6 - stateFrame) * 1.4 : 0;
        const crouch = state === 'BLOCK_CROUCH';

        legs.sx = 1.14;
        legs.sy = crouch ? 0.66 : 0.94;
        legs.ox = -recoil * 0.4;

        torso.ox = -8 - recoil;
        torso.oy = crouch ? Math.round(dh * 0.2) : 0;
        torso.rot = -0.16;
        torso.skewX = 0.14;
        torso.sy = crouch ? 0.72 : 0.96;

        head.ox = -10 - recoil;
        head.oy = crouch ? Math.round(dh * 0.28) : 2;
        head.rot = -0.12;
        break;
      }
      case 'HITSTUN': {
        // Head recoils FIRST before torso with sharp impact tremor!
        const jitter = stateFrame < 7 ? Math.sin(stateFrame * 2.8) * 5.5 : 0;
        legs.ox = -4 + jitter * 0.3;
        legs.skewX = 0.08;

        torso.ox = -14 + jitter * 0.7;
        torso.rot = -0.24;
        torso.skewX = 0.2;
        torso.sy = 1.05;

        head.ox = -24 + jitter;
        head.oy = -2;
        head.rot = -0.34;
        head.skewX = 0.26;
        break;
      }
      case 'KNOCKDOWN':
      case 'DEFEAT': {
        useUnifiedBody = true;
        if (!grounded && state === 'KNOCKDOWN') {
          // Spinning parabolic tumble while launched through the air
          unified.rot = -Math.min(4.8, stateFrame * 0.22);
          unified.oy = -26;
        } else {
          const t = Math.min(1, stateFrame / 14);
          unified.rot = -1.52 * (1 - (1 - t) * (1 - t));
          unified.oy = -16 * t;
        }
        break;
      }
      case 'GETUP': {
        useUnifiedBody = true;
        const k = Math.max(0, 1 - stateFrame / 16);
        unified.rot = -0.62 * k;
        unified.sy = 0.84 + 0.16 * (1 - k);
        break;
      }
      case 'VICTORY': {
        const hop = Math.abs(Math.sin(animTime * 6.5));
        legs.oy = -hop * 12;
        torso.oy = -hop * 15;
        torso.sy = 1 + Math.sin(animTime * 6.5) * 0.05;
        head.oy = -Math.abs(Math.sin(animTime * 6.5 - 0.2)) * 17;
        head.rot = Math.sin(animTime * 3.2) * 0.08;
        break;
      }
      default:
        break;
    }

    // Blend real 4x4 motion profile keyframe data across the 3 slices (preserving feet anchor)
    const mp = this._sampleMotionProfile(state, animTime, stateFrame, agility);
    if (mp && !useUnifiedBody) {
      const mpLag = this._sampleMotionProfile(state, Math.max(0, animTime - 0.08), Math.max(0, stateFrame - 3), agility) || mp;
      const wBase = 0.42;
      legs.ox += mp.offsetX * 0.16 * wBase;
      legs.sx *= 1 + (mp.scaleX - 1) * 0.25 * wBase;
      legs.sy *= 1 + (mp.scaleY - 1) * 0.25 * wBase;

      torso.ox += mp.offsetX * 0.65 * wBase;
      torso.oy += mp.offsetY * 0.35 * wBase;
      torso.skewX += -mp.lean * 0.45 * wBase;
      torso.rot += mp.lean * 0.32 * wBase;
      torso.sx *= 1 + (mp.scaleX - 1) * 0.45 * wBase;
      torso.sy *= 1 + (mp.scaleY - 1) * 0.35 * wBase;

      head.ox += mpLag.offsetX * 0.55 * wBase;
      head.oy += mpLag.offsetY * 0.32 * wBase;
      head.rot += mpLag.lean * 0.26 * wBase;
    }

    // Apply elastic landing squash across slices (head lags behind slightly!)
    if (landingSquash > 0.01 && !useUnifiedBody && (state === 'IDLE' || state === 'WALK_F' || state === 'WALK_B' || state === 'CROUCH' || state === 'DASH_F' || state === 'DASH_B')) {
      legs.sx *= 1 + landingSquash * 0.28;
      legs.sy *= 1 - landingSquash * 0.22;
      torso.oy += Math.round(landingSquash * 12);
      torso.sx *= 1 + landingSquash * 0.18;
      torso.sy *= 1 - landingSquash * 0.14;
      head.oy += Math.round(landingSquash * 16);
    }

    const drawSlice = (sy, sh, dst, pose) => {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(Math.round(pose.ox), Math.round(pose.oy));
      if (pose.rot !== 0) ctx.rotate(pose.rot);
      if (pose.skewX !== 0) ctx.transform(1, 0, pose.skewX, 1, 0, 0);
      if (pose.sx !== 1 || pose.sy !== 1) ctx.scale(pose.sx, pose.sy);
      drawPixelCanvasTinted(ctx, img, 0, sy, iw, sh, dst.dx, dst.dy, dst.dw, dst.dh, tintColor);
      ctx.restore();
    };

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.scale(facing, 1);

    if (useUnifiedBody) {
      ctx.translate(Math.round(unified.ox), Math.round(unified.oy));
      if (unified.rot !== 0) ctx.rotate(unified.rot);
      ctx.scale(unified.sx, unified.sy);
      drawPixelCanvasTinted(ctx, img, 0, 0, iw, ih, Math.round(-dw * 0.5), Math.round(-dh), dw, dh, tintColor);
    } else {
      // Draw bottom-to-top: Legs -> Torso -> Head
      drawSlice(syL, shL, dstL, legs);
      drawSlice(syT, shT, dstT, torso);
      drawSlice(syH, shH, dstH, head);
    }

    // Flashing Pixel Guard Shield Barrier when blocking
    if (!tintColor && (state === 'BLOCK_STAND' || state === 'BLOCK_CROUCH')) {
      const flash = blockFlashFrames > 0 && Math.floor(blockFlashFrames) % 2 === 0;
      const syTop = state === 'BLOCK_CROUCH' ? -Math.round(dh * 0.72) : -Math.round(dh * 0.94);
      const bh = state === 'BLOCK_CROUCH' ? Math.round(dh * 0.62) : Math.round(dh * 0.76);
      const bx = Math.round(dw * 0.36);
      ctx.fillStyle = flash ? '#ffffff' : '#38bdf8';
      ctx.fillRect(bx, syTop, flash ? 10 : 7, bh);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(bx + 2, syTop + 6, 3, Math.max(8, bh - 12));
      if (flash) {
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(bx + 8, syTop + 8, 6, bh - 16);
      }
    }

    // Bold Full-Hitbox Pixel Smear Arcs / Punches / Kicks
    if (!tintColor && inActiveSmear) {
      if (state === 'ATTACK_LIGHT') {
        const y0 = -Math.round(dh * 0.68);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(Math.round(dw * 0.16), y0 - 2, 66, 12);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(dw * 0.24), y0 + 1, 56, 6);
        ctx.fillRect(Math.round(dw * 0.66), y0 - 7, 14, 22);
      } else if (state === 'ATTACK_MEDIUM' && isAntiAir) {
        for (let i = 0; i < 8; i++) {
          const a = 0.65 - i * 0.31;
          const px = Math.round(dw * 0.08 + Math.cos(a) * 52);
          const py = Math.round(-dh * 0.74 + Math.sin(a) * 66);
          ctx.fillStyle = i < 2 ? auraColor : '#fbbf24';
          ctx.fillRect(px, py, 14, 14);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px + 3, py + 3, 7, 7);
        }
      } else if (state === 'ATTACK_MEDIUM') {
        for (let i = 0; i < 7; i++) {
          const a = -1.05 + i * 0.32;
          const px = Math.round(dw * 0.22 + Math.cos(a) * 58);
          const py = Math.round(-dh * 0.56 + Math.sin(a) * 40);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(px, py, 13, 13);
          if (i >= 1 && i <= 5) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(px + 3, py + 3, 7, 7);
          }
        }
      } else if (state === 'ATTACK_HEAVY') {
        for (let i = 0; i < 9; i++) {
          const a = -1.18 + i * 0.29;
          const px = Math.round(dw * 0.18 + Math.cos(a) * 74);
          const py = Math.round(-dh * 0.58 + Math.sin(a) * 52);
          ctx.fillStyle = i % 2 === 0 ? '#e11d48' : (i % 3 === 0 ? superAuraColor : auraColor);
          ctx.fillRect(px, py, 16, 16);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px + 4, py + 4, 8, 8);
        }
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(Math.round(dw * 0.14), -Math.round(dh * 0.74), 76, 5);
        ctx.fillRect(Math.round(dw * 0.08), -Math.round(dh * 0.42), 82, 5);
      } else if (state === 'ATTACK_AIR') {
        for (let i = 0; i < 6; i++) {
          const a = -0.6 + i * 0.32;
          const px = Math.round(dw * 0.18 + Math.cos(a) * 48);
          const py = Math.round(-dh * 0.36 + Math.sin(a) * 32);
          ctx.fillStyle = auraColor;
          ctx.fillRect(px, py, 12, 12);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px + 3, py + 3, 6, 6);
        }
      } else if (state === 'ATTACK_SPECIAL' || state === 'ATTACK_SUPER') {
        ctx.fillStyle = state === 'ATTACK_SUPER' ? superAuraColor : auraColor;
        ctx.fillRect(Math.round(dw * 0.26), -Math.round(dh * 0.76), 54, Math.round(dh * 0.5));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(dw * 0.34), -Math.round(dh * 0.64), 38, Math.round(dh * 0.26));
      }
    }
    ctx.restore();
    return true;
  }

  getStatus() {
    let sheetsLoaded = 0;
    for (const rec of this.sheets.values()) {
      if (rec.ready) sheetsLoaded += 1;
    }
    return {
      manifestLoaded: this.manifestLoaded,
      registeredCount: this.registered.size,
      idlesLoaded: this.idles.size,
      sheetsLoaded,
      portraitsLoaded: this.portraits.size,
      cutscenesLoaded: this.cutscenes.size,
      cutsceneLayersLoaded: this.cutsceneLayers.size,
      planetsRegistered: this.planetsRegistered,
      planetsLoaded: this.planets.size,
      motionProfileLoaded: this.motionProfileLoaded,
      motionTrackCount: this.motionProfile && this.motionProfile.animations ? Object.keys(this.motionProfile.animations).length : 0,
    };
  }
}

export const spriteLoader = new SpriteLoader();
