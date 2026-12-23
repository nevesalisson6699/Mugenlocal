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
  CHARGE: 'charge',
  WALK_F: 'walk',
  WALK_B: 'walkBack',
  DASH_F: 'dash',
  DASH_B: 'dash',
  JUMP: 'jump',
  ATTACK_AIR: 'air',
  CROUCH: 'crouch',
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
    this.lastAnimState = new Map(); // id -> { animKey, frameIndex, frameCount }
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

  hasRegisteredSheet(fighterId) {
    const entry = this.registered.get(fighterId);
    return Boolean(entry && entry.sheet && entry.meta);
  }

  getLastAnimState(fighterId) {
    return this.lastAnimState.get(fighterId) || null;
  }

  /**
   * Desenha um frame da sprite sheet externa multi-frame (se carregada).
   * Sincroniza golpes/ações com o tempo real do estado (`move.startup + active + recovery`).
   */
  drawSheetFrame(ctx, fighterId, state, animTime, stateFrame = 0, opts = {}) {
    const rec = this.sheets.get(fighterId);
    if (!rec || !rec.ready || !rec.meta) return false;

    const {
      facing = 1,
      tintColor = null,
      scaleMult = 1,
      move = null,
      vx = 0,
      vy = 0,
      landingSquash = 0,
      auraColor = '#38bdf8',
      blockFlashFrames = 0,
    } = opts;
    const meta = rec.meta;
    const grid = Array.isArray(meta.grid) && meta.grid.length === 2 ? meta.grid : null;
    const cols = grid ? Math.max(1, grid[0]) : 0;
    const rows = grid ? Math.max(1, grid[1]) : 0;
    const fw = grid && rec.image.naturalWidth ? Math.floor(rec.image.naturalWidth / cols) : (meta.frameW || 64);
    const fh = grid && rec.image.naturalHeight ? Math.floor(rec.image.naturalHeight / rows) : (meta.frameH || 64);
    const anchorY = typeof meta.anchorY === 'number' ? meta.anchorY : fh;
    const requestedScale = Number.isFinite(meta.scale) && meta.scale > 0 ? meta.scale : 2.4;
    const drawScale = Math.min(requestedScale * scaleMult, 176 / Math.max(1, fh));

    const desiredKey = mapStateToAnim(state);
    const anims = meta.animations || {};
    const fallbacks = {
      charge: 'idle',
      dash: 'walk',
      walkBack: 'walk',
      air: 'jump',
      medium: 'heavy',
    };
    const resolvedKey = anims[desiredKey]
      ? desiredKey
      : (fallbacks[desiredKey] && anims[fallbacks[desiredKey]])
        ? fallbacks[desiredKey]
        : 'idle';
    const anim = anims[resolvedKey] || { row: 0, frames: 1, fps: 8, loop: true };

    const frameList = Array.isArray(anim.frames) ? anim.frames : null;
    const count = frameList ? Math.max(1, frameList.length) : Math.max(1, anim.frames || 1);
    const fps = anim.fps || 8;
    const isLoop = anim.loop !== false;
    const isMoveAction =
      state === 'ATTACK_LIGHT' ||
      state === 'ATTACK_MEDIUM' ||
      state === 'ATTACK_HEAVY' ||
      state === 'ATTACK_SPECIAL' ||
      state === 'ATTACK_SUPER' ||
      state === 'ATTACK_AIR';

    let frameIndex;
    if (isLoop) {
      frameIndex = Math.abs(Math.floor(animTime * fps)) % count;
    } else if (isMoveAction && move) {
      const total = Math.max(1, (move.startup || 4) + (move.active || 6) + (move.recovery || 10));
      const progress = Math.max(0, Math.min(0.999, stateFrame / total));
      frameIndex = Math.min(count - 1, Math.floor(progress * count));
    } else {
      frameIndex = Math.min(count - 1, Math.max(0, Math.floor((stateFrame / 60) * fps)));
    }

    if (!tintColor) {
      this.lastAnimState.set(fighterId, { animKey: resolvedKey, frameIndex, frameCount: count });
    }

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

    // Subtle responsive juice for multi-frame ANIM fighters (dash tilt, landing squash, hit-stun recoil)
    let ox = 0;
    let oy = 0;
    let rot = 0;
    let scX = 1;
    let scY = 1;

    if (state === 'DASH_F') {
      ox = 6;
      oy = -3;
      rot = 0.22;
      scX = 1.12;
      scY = 0.92;
    } else if (state === 'DASH_B') {
      ox = -6;
      oy = -3;
      rot = -0.18;
      scX = 1.08;
      scY = 0.94;
    } else if (state === 'HITSTUN') {
      ox = -6 + (stateFrame < 8 ? Math.sin(stateFrame * 3.4) * 3.5 : 0);
      rot = -0.18;
    } else if (state === 'JUMP' || state === 'ATTACK_AIR') {
      rot = Math.max(-0.14, Math.min(0.16, (vx * facing) / 1800));
      if (vy < -140) {
        scX = 0.94;
        scY = 1.08;
      }
    }
    if (landingSquash > 0.01 && (state === 'IDLE' || state === 'WALK_F' || state === 'WALK_B' || state === 'CROUCH')) {
      scX *= 1 + landingSquash * 0.16;
      scY *= 1 - landingSquash * 0.14;
    }

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.scale(facing, 1);
    if (ox !== 0 || oy !== 0) ctx.translate(Math.round(ox), Math.round(oy));
    if (rot !== 0) ctx.rotate(rot);
    if (scX !== 1 || scY !== 1) ctx.scale(scX, scY);
    drawPixelCanvasTinted(ctx, rec.image, sx, sy, fw, fh, dx, dy, dw, dh, tintColor);

    if (!tintColor && (state === 'BLOCK_STAND' || state === 'BLOCK_CROUCH')) {
      this._drawGuardShield(ctx, dw, dh, state, blockFlashFrames, animTime, auraColor);
    }

    ctx.restore();
    return true;
  }

  _drawGuardShield(ctx, dw, dh, state, blockFlashFrames, animTime, auraColor = '#38bdf8') {
    const flash = blockFlashFrames > 0;
    const pulse = Math.floor(animTime * 18) % 2 === 0;
    const syTop = state === 'BLOCK_CROUCH' ? -Math.round(dh * 0.68) : -Math.round(dh * 0.88);
    const bh = state === 'BLOCK_CROUCH' ? Math.round(dh * 0.56) : Math.round(dh * 0.72);
    const bx = Math.round(dw * 0.28);
    const bw = flash ? 14 : 9;

    // Soft translucent backing plate
    ctx.fillStyle = flash ? 'rgba(255, 255, 255, 0.72)' : 'rgba(56, 189, 248, 0.34)';
    ctx.fillRect(bx - 4, syTop - 2, bw + 8, bh + 4);

    // Beveled arcade energy barrier
    ctx.fillStyle = flash ? '#ffffff' : (pulse ? '#38bdf8' : auraColor);
    ctx.fillRect(bx, syTop, bw, bh);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(bx + bw - 3, syTop + 4, 3, Math.max(8, bh - 8));
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(bx + 2, syTop + 6, 3, Math.max(8, bh - 12));

    // Top/bottom pixel shield caps
    ctx.fillStyle = flash ? '#fef08a' : '#e0f2fe';
    ctx.fillRect(bx - 5, syTop, 8, 5);
    ctx.fillRect(bx - 5, syTop + bh - 5, 8, 5);

    // Impact sparks burst while absorbing hit
    if (flash) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx + bw + 2, syTop + Math.round(bh * 0.22), 10, 4);
      ctx.fillRect(bx + bw + 5, syTop + Math.round(bh * 0.5), 14, 5);
      ctx.fillRect(bx + bw + 2, syTop + Math.round(bh * 0.76), 9, 4);
    }
  }

  /**
   * Desenha `idle.png` (sprite único dos 17 lutadores clássicos) como UM SPRITE ÍNTEGRO
   * ancorado nos pés `(0, 0)` — SEM fatiamento em bandas para zero cabeça deslocada!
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
    const agility = walkSpeed >= 330 ? 1.2 : walkSpeed <= 270 ? 0.78 : 1.0;

    let ox = 0;
    let oy = 0;
    let rot = 0;
    let sx = 1;
    let sy = 1;
    let inActiveSmear = false;

    switch (state) {
      case 'IDLE': {
        // Elastic volume-preserving breathing (0.95..1.05) + rhythmic X sway
        const b = Math.sin(animTime * 4.6 * agility);
        sy = 1 + b * 0.05;
        sx = 1 - b * 0.045;
        ox = Math.sin(animTime * 2.4 * agility) * 2.0;
        break;
      }
      case 'WALK_F': {
        // Arcade bounce step (4-6px hop) + 13° forward lean
        const hop = Math.abs(Math.sin(animTime * 11.5 * agility));
        oy = -Math.round(hop * 6);
        rot = 0.23;
        sx = 1.03;
        sy = 0.97 + hop * 0.05;
        break;
      }
      case 'WALK_B': {
        // Cautious back step hop + -8° backward lean
        const hop = Math.abs(Math.sin(animTime * 9.8 * agility));
        oy = -Math.round(hop * 4.5);
        rot = -0.14;
        sx = 1.02;
        sy = 0.98 + hop * 0.03;
        break;
      }
      case 'DASH_F': {
        ox = 8;
        oy = -4;
        rot = 0.35; // ~20°
        sx = 1.18;
        sy = 0.86;
        break;
      }
      case 'DASH_B': {
        ox = -8;
        oy = -4;
        rot = -0.28;
        sx = 1.14;
        sy = 0.88;
        break;
      }
      case 'CROUCH': {
        sx = 1.12;
        sy = 0.78;
        break;
      }
      case 'CHARGE': {
        const tremor = Math.sin(animTime * 68) * 2.2;
        const swell = Math.min(0.08, chargeTimer * 0.04);
        ox = tremor;
        sx = 1.05 + swell;
        sy = 0.96 + swell * 0.5;
        break;
      }
      case 'JUMP':
      case 'ATTACK_AIR': {
        const airTilt = Math.max(-0.24, Math.min(0.26, (vx * facing) / 1400));
        if (vy < -140) {
          // Strong takeoff vertical stretch
          sx = 0.84;
          sy = 1.22;
        } else if (vy > 180) {
          // Falling compression
          sx = 1.1;
          sy = 0.92;
        }
        rot = state === 'ATTACK_AIR' ? airTilt + 0.24 : airTilt;
        if (state === 'ATTACK_AIR') inActiveSmear = true;
        break;
      }
      case 'ATTACK_LIGHT':
      case 'ATTACK_MEDIUM':
      case 'ATTACK_HEAVY':
      case 'ATTACK_SPECIAL':
      case 'ATTACK_SUPER': {
        const startup = (move && move.startup) || (state === 'ATTACK_LIGHT' ? 4 : state === 'ATTACK_HEAVY' ? 8 : 10);
        const active = (move && move.active) || 6;
        const recovery = (move && move.recovery) || 12;
        const f = stateFrame;
        const isHeavy = state === 'ATTACK_HEAVY';
        const isSpec = state === 'ATTACK_SPECIAL' || state === 'ATTACK_SUPER';

        if (f < startup) {
          // Phase 1: Wind-up anticipation (pull back, negative lean & slight compression)
          const k = startup > 0 ? Math.min(1, f / startup) : 1;
          ox = -(isHeavy ? 14 : isSpec ? 11 : 9) * k;
          rot = -(isHeavy ? 0.22 : isSpec ? 0.16 : 0.14) * k;
          sx = 1 - 0.08 * k;
          sy = 1 + 0.07 * k;
        } else if (f < startup + active) {
          // Phase 2: Impact + aggressive lunge + horizontal stretch!
          inActiveSmear = true;
          ox = isHeavy ? 22 : isSpec ? 18 : 14;
          rot = isAntiAir ? -0.14 : (isHeavy ? 0.42 : isSpec ? 0.36 : 0.31); // 18°-24°
          sx = isHeavy ? 1.26 : 1.18;
          sy = isHeavy ? 0.86 : 0.9;
          if (isAntiAir) oy = -12;
        } else {
          // Phase 3: Elastic recovery return to guard
          const r = Math.min(1, (f - startup - active) / Math.max(1, recovery));
          const easeOut = 1 - r;
          const overshoot = Math.sin(r * Math.PI) * 0.06;
          ox = (isHeavy ? 16 : 10) * easeOut;
          rot = (isHeavy ? 0.22 : 0.14) * easeOut;
          sx = 1 + 0.1 * easeOut - overshoot;
          sy = 1 - 0.06 * easeOut + overshoot * 0.8;
        }
        break;
      }
      case 'BLOCK_STAND': {
        const recoil = stateFrame < 6 ? (6 - stateFrame) * 1.4 : 0;
        ox = -5 - recoil;
        rot = -0.14;
        sx = 1.08;
        sy = 0.9;
        break;
      }
      case 'BLOCK_CROUCH': {
        const recoil = stateFrame < 6 ? (6 - stateFrame) * 1.2 : 0;
        ox = -4 - recoil;
        rot = -0.12;
        sx = 1.14;
        sy = 0.78;
        break;
      }
      case 'HITSTUN': {
        const jitter = stateFrame < 8 ? Math.sin(stateFrame * 3.1) * 5 : 0;
        ox = -12 + jitter;
        rot = -0.32; // ~-18° recoil
        sx = 0.94;
        sy = 1.06;
        break;
      }
      case 'KNOCKDOWN':
      case 'DEFEAT': {
        if (!grounded && state === 'KNOCKDOWN') {
          rot = -Math.min(4.8, stateFrame * 0.24);
          oy = -26;
        } else {
          const t = Math.min(1, stateFrame / 14);
          rot = -1.52 * (1 - (1 - t) * (1 - t));
          oy = -14 * t;
        }
        break;
      }
      case 'GETUP': {
        const k = Math.max(0, 1 - stateFrame / 16);
        rot = -0.5 * k;
        sy = 0.9 + 0.1 * (1 - k);
        break;
      }
      case 'VICTORY': {
        const hop = Math.abs(Math.sin(animTime * 6.0));
        oy = -Math.round(hop * 9);
        break;
      }
      default:
        break;
    }

    // 6-frame landing squash peaking at scaleX=1.24 / scaleY=0.78
    if (landingSquash > 0.01 && (state === 'IDLE' || state === 'WALK_F' || state === 'WALK_B' || state === 'CROUCH')) {
      sx *= 1 + landingSquash * 0.24;
      sy *= 1 - landingSquash * 0.22;
    }

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.scale(facing, 1);
    ctx.translate(Math.round(ox), Math.round(oy));
    if (rot !== 0) ctx.rotate(rot);
    if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);

    // Draw intact single whole sprite anchored cleanly at feet (0, 0)
    drawPixelCanvasTinted(ctx, img, 0, 0, iw, ih, Math.round(-dw * 0.5), Math.round(-dh), dw, dh, tintColor);

    if (!tintColor && (state === 'BLOCK_STAND' || state === 'BLOCK_CROUCH')) {
      this._drawGuardShield(ctx, dw, dh, state, blockFlashFrames, animTime, auraColor);
    }

    // Large crisp smear arcs covering hitbox in front of body (never distorting the sprite!)
    if (!tintColor && inActiveSmear) {
      if (state === 'ATTACK_LIGHT') {
        const y0 = -Math.round(dh * 0.65);
        const x0 = Math.round(dw * 0.16);
        // Fist speed streaks + bold golden-white impact crescent
        ctx.fillStyle = auraColor;
        ctx.fillRect(x0 - 4, y0 - 8, 66, 20);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(x0 + 2, y0 - 5, 62, 14);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x0 + 10, y0 - 1, 56, 6);
        ctx.fillRect(x0 + 54, y0 - 12, 8, 28);
      } else if (state === 'ATTACK_HEAVY') {
        // Wide glowing crescent kick smear covering full heavy hitbox
        for (let i = 0; i < 10; i++) {
          const a = -1.25 + i * 0.27;
          const px = Math.round(dw * 0.16 + Math.cos(a) * 78);
          const py = Math.round(-dh * 0.56 + Math.sin(a) * 56);
          ctx.fillStyle = i % 2 === 0 ? auraColor : superAuraColor;
          ctx.fillRect(px - 2, py - 2, 18, 18);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px + 3, py + 3, 8, 8);
        }
      } else if (state === 'ATTACK_SPECIAL' || state === 'ATTACK_SUPER') {
        const ringColor = state === 'ATTACK_SUPER' ? superAuraColor : auraColor;
        for (let i = 0; i < 9; i++) {
          const a = -1.2 + i * 0.3;
          const px = Math.round(dw * 0.2 + Math.cos(a) * 68);
          const py = Math.round(-dh * 0.58 + Math.sin(a) * 50);
          ctx.fillStyle = ringColor;
          ctx.fillRect(px - 2, py - 2, 16, 16);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px + 3, py + 3, 6, 6);
        }
      } else if (state === 'ATTACK_AIR') {
        for (let i = 0; i < 7; i++) {
          const a = -0.75 + i * 0.28;
          const px = Math.round(dw * 0.18 + Math.cos(a) * 54);
          const py = Math.round(-dh * 0.38 + Math.sin(a) * 38);
          ctx.fillStyle = auraColor;
          ctx.fillRect(px, py, 14, 14);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px + 3, py + 3, 6, 6);
        }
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
