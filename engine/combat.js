/**
 * MUGEN: BATTLEWORLD — Sistema de Combate (Hitboxes, Projéteis, Beams, Clones, Hitstop, Combos)
 */

import { FLOOR_Y, LEFT_WALL, RIGHT_WALL } from '../stages/battleworld.js';
import { STATE } from './fighter.js';
import { drawCharacterArt } from './charArt.js';
import { spriteLoader } from './spriteLoader.js';

function rectsOverlap(a, b) {
  return a && b && a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class CombatSystem {
  constructor(audio, stage) {
    this.audio = audio;
    this.stage = stage;
    this.projectiles = [];
    this.beams = [];
    this.shockwaves = [];
    this.clones = [];
    this.pillars = [];
    this.particles = [];
    this.callouts = [];
    this.hitstopFrames = 0;
    this.shakeAmount = 0;
    this.onSuperActivate = null;
    this.onSpecialActivate = null;
  }

  reset() {
    this.projectiles = [];
    this.beams = [];
    this.shockwaves = [];
    this.clones = [];
    this.pillars = [];
    this.particles = [];
    this.callouts = [];
    this.hitstopFrames = 0;
    this.shakeAmount = 0;
  }

  resolvePushboxes(f1, f2) {
    const p1 = f1.getPushbox();
    const p2 = f2.getPushbox();
    if (!rectsOverlap(p1, p2)) return;

    const overlapX = Math.min(p1.x + p1.w, p2.x + p2.w) - Math.max(p1.x, p2.x);
    if (overlapX <= 0) return;

    const push = overlapX * 0.52;
    if (f1.x <= f2.x) {
      f1.x -= push;
      f2.x += push;
    } else {
      f1.x += push;
      f2.x -= push;
    }

    // Clamp to arena walls and push back if cornered
    if (f1.x < LEFT_WALL) {
      const diff = LEFT_WALL - f1.x;
      f1.x = LEFT_WALL;
      f2.x = Math.min(RIGHT_WALL, f2.x + diff);
    } else if (f1.x > RIGHT_WALL) {
      const diff = f1.x - RIGHT_WALL;
      f1.x = RIGHT_WALL;
      f2.x = Math.max(LEFT_WALL, f2.x - diff);
    }
    if (f2.x < LEFT_WALL) {
      const diff = LEFT_WALL - f2.x;
      f2.x = LEFT_WALL;
      f1.x = Math.min(RIGHT_WALL, f1.x + diff);
    } else if (f2.x > RIGHT_WALL) {
      const diff = f2.x - RIGHT_WALL;
      f2.x = RIGHT_WALL;
      f1.x = Math.max(LEFT_WALL, f1.x - diff);
    }
  }

  spawnProjectile(owner, move) {
    const p = move.projectile;
    const x = owner.x + owner.facing * 56;
    const y = owner.y - 78;
    this.projectiles.push({
      owner,
      x,
      y,
      vx: owner.facing * p.speed,
      radius: p.radius,
      color: p.color,
      coreColor: p.coreColor,
      shape: p.shape,
      tier: p.tier || 'light',
      life: p.life || 2.0,
      move,
    });
  }

  spawnBeam(owner, move) {
    this.beams.push({
      owner,
      x: owner.x + owner.facing * 54,
      y: owner.y - 78,
      dir: owner.facing,
      length: 1450,
      height: 88,
      life: 0.9,
      maxLife: 0.9,
      color: move.beamColor || '#38bdf8',
      coreColor: move.beamCore || '#fef9c3',
      move,
      hitCooldown: 0,
      hitsLeft: move.hits || 8,
    });
    this.shakeAmount = Math.max(this.shakeAmount, 14);
  }

  spawnShockwave(owner, move) {
    const x = owner.x + owner.facing * 72;
    const y = owner.y - 82;
    const waveColor = move.shockwaveColor || '#86efac';
    const waveCore = move.shockwaveCore || '#ffffff';
    this.shockwaves.push({
      owner,
      x,
      y,
      dir: owner.facing,
      radius: 26,
      maxRadius: move.shockwaveRadius || 210,
      color: waveColor,
      coreColor: waveCore,
      life: 0.42,
      maxLife: 0.42,
      hasHit: false,
      move,
    });

    // Cancel light projectiles caught in the shockwave.
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      if (pr.owner !== owner && pr.tier === 'light' && Math.hypot(pr.x - x, pr.y - y) < 260) {
        this._spawnSparks(pr.x, pr.y, waveColor, 14);
        this.callouts.push({ x: pr.x, y: pr.y - 24, text: 'ANULADO!', color: waveColor, life: 0.7 });
        this.projectiles.splice(i, 1);
      }
    }
    this.shakeAmount = Math.max(this.shakeAmount, 12);
  }

  spawnShadowClones(owner, opponent, move) {
    const targetX = opponent ? opponent.x : owner.x + owner.facing * 220;
    const offsets = [-115, 115, -55];
    offsets.forEach((ox, idx) => {
      this.clones.push({
        owner,
        target: opponent,
        def: owner.def,
        x: Math.max(LEFT_WALL, Math.min(RIGHT_WALL, targetX + ox)),
        y: FLOOR_Y,
        facing: ox < 0 ? 1 : -1,
        delay: idx * 0.16,
        life: 0.92,
        didHit: false,
        move,
        isFinisher: idx === 2,
        color: '#38bdf8',
      });
      this._spawnSparks(targetX + ox, FLOOR_Y - 60, '#e2e8f0', 10);
    });
  }

  spawnUltraBarrage(owner, opponent, move) {
    const targetX = opponent ? opponent.x : owner.x + owner.facing * 200;
    // Teleport Shaggy right behind/near opponent
    const side = opponent ? -opponent.facing : owner.facing;
    owner.x = Math.max(LEFT_WALL, Math.min(RIGHT_WALL, targetX + side * 95));
    owner.facing = targetX >= owner.x ? 1 : -1;
    this._spawnSparks(owner.x, owner.y - 70, '#4ade80', 18);

    // Spawn 6 chaotic emerald energy flashes hitting the opponent zone
    for (let i = 0; i < 6; i++) {
      const ox = (i % 2 === 0 ? -1 : 1) * (25 + (i % 3) * 28);
      this.clones.push({
        owner,
        target: opponent,
        def: owner.def,
        x: Math.max(LEFT_WALL, Math.min(RIGHT_WALL, targetX + ox)),
        y: FLOOR_Y - (i % 3) * 26,
        facing: ox < 0 ? 1 : -1,
        delay: i * 0.12,
        life: 0.55,
        didHit: false,
        move,
        isFinisher: i === 5,
        color: '#4ade80',
      });
    }
    this.shakeAmount = Math.max(this.shakeAmount, 12);
  }

  spawnDoomPillars(owner, opponent, move) {
    const baseTargetX = opponent ? opponent.x : owner.x + owner.facing * 220;
    const offsets = [0, -90, 90, -45, 45];
    offsets.forEach((ox, idx) => {
      const px = Math.max(LEFT_WALL + 20, Math.min(RIGHT_WALL - 20, baseTargetX + ox));
      this.pillars.push({
        owner,
        target: opponent,
        x: px,
        width: 78,
        delay: idx * 0.13,
        life: 0.44,
        maxLife: 0.44,
        activated: false,
        didHit: false,
        isFinisher: idx === offsets.length - 1,
        move,
      });
    });
    this.shakeAmount = Math.max(this.shakeAmount, 14);
  }

  triggerSeismicSlam(owner, move, stage) {
    this.shakeAmount = Math.max(this.shakeAmount, 22);
    if (stage) {
      stage.addImpactMark(owner.x, 1.8);
      stage.spawnDust(owner.x, FLOOR_Y, -1, 18, '#94a3b8cc');
      stage.spawnDust(owner.x, FLOOR_Y, 1, 18, '#94a3b8cc');
    }
    // Spawn flying rock debris particles
    for (let i = 0; i < 20; i++) {
      this.particles.push({
        x: owner.x + (Math.random() - 0.5) * 140,
        y: FLOOR_Y - 8,
        vx: (Math.random() - 0.5) * 580,
        vy: -240 - Math.random() * 440,
        size: 6 + Math.random() * 8,
        life: 0.75 + Math.random() * 0.35,
        maxLife: 1.1,
        gravity: 1300,
        color: i % 3 === 0 ? '#4ade80' : '#64748b',
      });
    }
  }

  _spawnSparks(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 120 + Math.random() * 320;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + Math.random() * 4,
        life: 0.22 + Math.random() * 0.2,
        maxLife: 0.42,
        gravity: 220,
        color,
      });
    }
  }

  _spawnDirectionalSparks(x, y, dir, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 1.15;
      const angle = (dir >= 0 ? 0 : Math.PI) + spread;
      const spd = 190 + Math.random() * 400;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 60,
        size: 4 + Math.random() * 4,
        life: 0.24 + Math.random() * 0.18,
        maxLife: 0.42,
        gravity: 300,
        color: i % 4 === 0 ? '#ffffff' : color,
      });
    }
  }

  applyHit(attacker, defender, move, defenderInput, isProjectile = false, customHitX = null, customHitY = null) {
    if (!defender || defender.invulnFrames > 0 || defender.hp <= 0) return false;

    const hitX = customHitX !== null ? customHitX : (attacker.x + defender.x) * 0.5;
    const hitY = customHitY !== null ? customHitY : defender.y - defender.def.attributes.height * 0.62;

    // Check if defender is holding dedicated Defense (I) OR classic back-guard
    const holdingBlockBtn = Boolean(defenderInput && defenderInput.block) || defender.isBlocking;
    const holdingBack = Boolean(defenderInput && (defender.facing === 1 ? defenderInput.left : defenderInput.right));
    const canBlock =
      (holdingBlockBtn || holdingBack) &&
      defender.grounded &&
      !defender.isAttacking &&
      defender.state !== STATE.CHARGE &&
      defender.state !== STATE.HITSTUN &&
      defender.state !== STATE.KNOCKDOWN &&
      defender.state !== STATE.GETUP;

    if (canBlock) {
      const chip = Math.max(0, Math.round((move.chipDamage || 0) * 0.65));
      defender.hp = Math.max(1, defender.hp - chip);
      defender.state = defenderInput && defenderInput.down ? STATE.BLOCK_CROUCH : STATE.BLOCK_STAND;
      defender.stateFrame = 0;
      defender.blockFlashFrames = 8;
      defender.stunFrames = move.blockstun || 10;
      defender.vx = attacker.facing * Math.min(180, (move.knockbackX || 160) * 0.45);
      attacker.addMeter((move.meterGain || 10) * 0.45, this.audio);
      defender.addMeter(6, this.audio);
      this.hitstopFrames = Math.max(this.hitstopFrames, Math.max(2, (move.hitstop || 4) - 1));
      const guardDir = defender.x >= attacker.x ? 1 : -1;
      this._spawnDirectionalSparks(hitX, hitY, guardDir, '#38bdf8', 12);
      this.callouts.push({ x: hitX, y: hitY - 26, text: 'DEFESA', color: '#38bdf8', life: 0.55 });
      if (this.audio) this.audio.playSfx('block');
      return true;
    }

    // Combo damage scaling
    const scaling = Math.max(0.42, 1 - attacker.comboCount * 0.08);
    let dmg = Math.max(1, Math.round(move.damage * scaling));

    // Hulk heavy super-armor!
    if (!isProjectile && defender.hasSuperArmor) {
      dmg = Math.max(1, Math.round(dmg * 0.5));
      defender.hp = Math.max(0, defender.hp - dmg);
      attacker.totalDamageDealt += dmg;
      defender.armorFlash = 1.0;
      defender.addMeter(10, this.audio);
      this.hitstopFrames = Math.max(this.hitstopFrames, 3);
      this.shakeAmount = Math.max(this.shakeAmount, 6);
      this._spawnSparks(hitX, hitY, '#86efac', 12);
      this.callouts.push({ x: hitX, y: hitY - 34, text: 'ARMOR!', color: '#4ade80', life: 0.65 });
      if (this.audio) this.audio.playSfx('hitLight');
      return true;
    }

    const isSuperMove =
      attacker.state === STATE.ATTACK_SUPER ||
      move.kind === 'super_beam' ||
      move.kind === 'super_projectile' ||
      move.kind === 'seismic_slam' ||
      move.kind === 'doom_pillars' ||
      move.kind === 'ultra_barrage' ||
      move.kind === 'shadow_clones';
    const isSpecialMove = attacker.state === STATE.ATTACK_SPECIAL || isProjectile;
    const isHeavyKick = attacker.state === STATE.ATTACK_HEAVY || move.damage >= 80;

    // Normal hit application + crisp 3-frame solid white impact flash
    defender.hp = Math.max(0, defender.hp - dmg);
    defender.hitFlashFrames = 3;
    attacker.totalDamageDealt += dmg;
    attacker.comboCount += 1;
    attacker.comboTimer = 1.35;
    if (attacker.comboCount > attacker.maxCombo) attacker.maxCombo = attacker.comboCount;

    attacker.addMeter(move.meterGain || 0, this.audio);
    defender.addMeter(Math.round(dmg * 0.14), this.audio);

    const knockDir = defender.x >= attacker.x ? 1 : -1;
    defender.vx = knockDir * (move.knockbackX || 200);
    if ((move.knockbackY || 0) < -120) {
      defender.vy = move.knockbackY;
      defender.y = Math.min(defender.y, FLOOR_Y - 2);
    }

    defender.currentMove = null;
    defender.currentMoveKey = null;
    defender.stateFrame = 0;

    if (move.damage >= 85 || move.knockbackX >= 300 || defender.hp <= 0) {
      // Parabolic knockdown arc with tumbling rotation & single floor bounce
      defender.state = STATE.KNOCKDOWN;
      defender.knockBounced = false;
      defender.vy = Math.min(move.knockbackY || -240, -290);
      defender.y = Math.min(defender.y, FLOOR_Y - 2);
      if (this.stage) this.stage.addImpactMark(defender.x, 0.9);
    } else {
      defender.state = STATE.HITSTUN;
      defender.stunFrames = move.hitstun || 16;
    }

    // Proportional arcade hitstop (3 light, 5 kick, 7-9 special/super) & screen shake
    const hitstop = isSuperMove
      ? Math.max(7, Math.min(9, move.hitstop || 8))
      : isSpecialMove
        ? Math.max(7, move.hitstop || 7)
        : isHeavyKick
          ? Math.max(5, move.hitstop || 5)
          : Math.max(3, move.hitstop || 3);
    const shake = isSuperMove ? 18 : isSpecialMove ? 13 : isHeavyKick ? 11 : 4.5;

    this.hitstopFrames = Math.max(this.hitstopFrames, hitstop);
    this.shakeAmount = Math.max(this.shakeAmount, shake);
    this._spawnDirectionalSparks(
      hitX,
      hitY,
      knockDir,
      isSuperMove ? '#fef08a' : (isHeavyKick || isSpecialMove ? '#fbbf24' : '#fb923c'),
      isSuperMove ? 22 : (isHeavyKick || isSpecialMove ? 16 : 11)
    );

    if (this.audio) this.audio.playSfx(isHeavyKick || isSpecialMove || isSuperMove ? 'hitHeavy' : 'hitLight');
    return true;
  }

  update(dt, f1, f2, p1Input, p2Input) {
    if (this.shakeAmount > 0) {
      this.shakeAmount = Math.max(0, this.shakeAmount - dt * 36);
    }

    // Melee hit checks
    for (const [atk, def, defIn] of [[f1, f2, p2Input], [f2, f1, p1Input]]) {
      const hb = atk.getActiveHitbox();
      if (hb && !atk.moveHasHit && rectsOverlap(hb, def.getHurtbox())) {
        if (this.applyHit(atk, def, atk.currentMove, defIn, false)) {
          atk.moveHasHit = true;
        }
      }
    }

    // Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx * dt;
      pr.life -= dt;

      const target = pr.owner === f1 ? f2 : f1;
      const targetIn = target === f1 ? p1Input : p2Input;
      const box = { x: pr.x - pr.radius, y: pr.y - pr.radius, w: pr.radius * 2, h: pr.radius * 2 };

      if (rectsOverlap(box, target.getHurtbox())) {
        this.applyHit(pr.owner, target, pr.move, targetIn, true, pr.x, pr.y);
        this._spawnSparks(pr.x, pr.y, pr.color, 16);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.life <= 0 || pr.x < LEFT_WALL - 80 || pr.x > RIGHT_WALL + 80) {
        this.projectiles.splice(i, 1);
      }
    }

    // Beams (Goku Super Kamehameha)
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      b.hitCooldown -= dt;
      b.x = b.owner.x + b.owner.facing * 54;
      b.y = b.owner.y - 78;

      const target = b.owner === f1 ? f2 : f1;
      const targetIn = target === f1 ? p1Input : p2Input;
      const bx = b.dir === 1 ? b.x : b.x - b.length;
      const box = { x: bx, y: b.y - b.height * 0.5, w: b.length, h: b.height };

      if (b.hitsLeft > 0 && b.hitCooldown <= 0 && rectsOverlap(box, target.getHurtbox())) {
        if (this.applyHit(b.owner, target, b.move, targetIn, true, target.x, b.y)) {
          b.hitsLeft -= 1;
          b.hitCooldown = 0.085;
        }
      }
      if (b.life <= 0) this.beams.splice(i, 1);
    }

    // Shockwaves (Hulk Thunderclap)
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const p = 1 - sw.life / sw.maxLife;
      sw.radius = 26 + p * sw.maxRadius;

      const target = sw.owner === f1 ? f2 : f1;
      const targetIn = target === f1 ? p1Input : p2Input;
      if (!sw.hasHit) {
        const dist = Math.hypot(target.x - sw.x, (target.y - 70) - sw.y);
        if (dist <= sw.radius + 32) {
          sw.hasHit = true;
          this.applyHit(sw.owner, target, sw.move, targetIn, true, target.x, sw.y);
        }
      }
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }

    // Shadow Clones & Shaggy Ultra Barrage
    for (let i = this.clones.length - 1; i >= 0; i--) {
      const c = this.clones[i];
      if (c.delay > 0) {
        c.delay -= dt;
        continue;
      }
      c.life -= dt;
      const target = c.target || (c.owner === f1 ? f2 : f1);
      const targetIn = target === f1 ? p1Input : p2Input;
      if (!c.didHit) {
        c.didHit = true;
        const hitMove = c.isFinisher
          ? { ...c.move, damage: Math.round(c.move.damage * 1.9), knockbackX: 500, knockbackY: -340, hitstop: 8 }
          : c.move;
        this.applyHit(c.owner, target, hitMove, targetIn, true, target.x, target.y - 72);
        this._spawnSparks(target.x, target.y - 72, c.color, c.isFinisher ? 22 : 10);
        if (c.isFinisher && this.audio) this.audio.playSfx('explosion');
      }
      if (c.life <= 0) this.clones.splice(i, 1);
    }

    // Doom Pillars (Dr. Doom's "Julgamento de Doom" SUPER)
    for (let i = this.pillars.length - 1; i >= 0; i--) {
      const pl = this.pillars[i];
      if (pl.delay > 0) {
        pl.delay -= dt;
        continue;
      }
      if (!pl.activated) {
        pl.activated = true;
        this.shakeAmount = Math.max(this.shakeAmount, 20);
        if (this.stage) {
          this.stage.addImpactMark(pl.x, 1.3);
          this.stage.spawnDust(pl.x - 20, FLOOR_Y, -1, 10, '#4ade80cc');
          this.stage.spawnDust(pl.x + 20, FLOOR_Y, 1, 10, '#4ade80cc');
        }
        this._spawnSparks(pl.x, FLOOR_Y - 18, '#4ade80', 14);
        if (this.audio) this.audio.playSfx('explosion');
      }

      pl.life -= dt;
      const target = pl.target || (pl.owner === f1 ? f2 : f1);
      const targetIn = target === f1 ? p1Input : p2Input;
      const box = { x: pl.x - pl.width * 0.5, y: FLOOR_Y - 520, w: pl.width, h: 520 };
      if (!pl.didHit && rectsOverlap(box, target.getHurtbox())) {
        pl.didHit = true;
        const hitMove = pl.isFinisher
          ? { ...pl.move, damage: Math.round(pl.move.damage * 1.35), knockbackX: 440, knockbackY: -360, hitstop: 7 }
          : { ...pl.move, knockbackX: 120, knockbackY: -180 };
        this.applyHit(pl.owner, target, hitMove, targetIn, true, pl.x, target.y - 70);
      }
      if (pl.life <= 0) this.pillars.splice(i, 1);
    }

    // Sparks / debris particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += (pt.gravity || 0) * dt;
      if (pt.y > FLOOR_Y) {
        pt.y = FLOOR_Y;
        pt.vy *= -0.45;
        pt.vx *= 0.72;
      }
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    // Floating callouts
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const ca = this.callouts[i];
      ca.y -= dt * 42;
      ca.life -= dt;
      if (ca.life <= 0) this.callouts.splice(i, 1);
    }
  }

  renderEntities(ctx) {
    ctx.imageSmoothingEnabled = false;
    // Clones / Ultra afterimages (external spriteSheet or pixel fallback)
    for (const c of this.clones) {
      if (c.delay > 0) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0.25, Math.min(0.88, c.life * 1.8));
      ctx.translate(Math.round(c.x), Math.round(c.y));
      const drewExt = spriteLoader.drawSheetFrame(ctx, c.def.id, STATE.ATTACK_HEAVY, performance.now() * 0.001, 10, {
        facing: c.facing,
        tintColor: c.color,
      });
      const drewIdle = !drewExt && spriteLoader.drawIdleSprite(ctx, c.def.id, STATE.ATTACK_HEAVY, performance.now() * 0.001, 10, {
        facing: c.facing,
        tintColor: c.color,
        targetHeight: Math.round(c.def.attributes.height * 1.08),
        accentColor: c.def.accentColor,
        auraColor: c.def.auraColor,
      });
      if (!drewExt && !drewIdle) {
        drawCharacterArt(ctx, c.def, {
          state: STATE.ATTACK_HEAVY,
          animTime: performance.now() * 0.001,
          facing: c.facing,
          vx: c.facing * 260,
          tintColor: c.color,
          superForm: true,
        });
      }
      ctx.restore();
    }

    // Pixel-art Projectiles (Kamehameha wave)
    for (const pr of this.projectiles) {
      const px = Math.round(pr.x);
      const py = Math.round(pr.y);
      const r = Math.round(pr.radius);
      const dir = pr.vx >= 0 ? 1 : -1;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.atan2(pr.vy || 0, pr.vx) + (pr.shape === 'batarang' ? performance.now() * 0.012 : 0));
      ctx.fillStyle = pr.color;
      if (pr.shape === 'orb') {
        ctx.fillRect(-r * 0.65, -r, r * 1.3, r * 2);
        ctx.fillRect(-r, -r * 0.65, r * 2, r * 1.3);
        ctx.fillRect(-r * 0.42, -r * 1.2, r * 0.84, r * 2.4);
        ctx.fillRect(-r * 1.2, -r * 0.42, r * 2.4, r * 0.84);
        ctx.fillStyle = pr.coreColor;
        ctx.fillRect(-r * 0.42, -r * 0.42, r * 0.84, r * 0.84);
      } else if (pr.shape === 'batarang') {
        ctx.fillRect(-r * 1.6, -r * 0.3, r * 3.2, r * 0.6);
        ctx.fillRect(-r * 1.1, -r * 0.9, r * 0.65, r * 0.7);
        ctx.fillRect(r * 0.45, r * 0.2, r * 0.65, r * 0.7);
        ctx.fillStyle = pr.coreColor;
        ctx.fillRect(-r * 0.25, -r * 0.25, r * 0.5, r * 0.5);
      } else {
        ctx.fillRect(-r, -Math.round(r * 0.7), r * 2, Math.round(r * 1.4));
        ctx.fillRect(-Math.round(r * 0.7), -r, Math.round(r * 1.4), r * 2);
        ctx.fillRect(-dir * (r + 36), -Math.round(r * 0.45), 38, Math.round(r * 0.9));
        ctx.fillRect(-dir * (r + 70), -Math.round(r * 0.22), 36, Math.round(r * 0.44));
        ctx.fillStyle = pr.coreColor;
        ctx.fillRect(-Math.round(r * 0.55), -Math.round(r * 0.55), Math.round(r * 1.1), Math.round(r * 1.1));
        ctx.fillRect(-dir * (r + 22), -Math.round(r * 0.2), 26, Math.round(r * 0.4));
      }
      ctx.restore();
    }

    // Pixel-art Beams (Super Kamehameha)
    for (const b of this.beams) {
      const fade = Math.min(1, (b.life / b.maxLife) * 2.2);
      const h = Math.round(b.height * (0.76 + 0.24 * (Math.floor(performance.now() / 45) % 2)));
      const xStart = Math.round(b.dir === 1 ? b.x : b.x - b.length);
      const by = Math.round(b.y);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(xStart, by - Math.round(h * 0.68), b.length, Math.round(h * 1.36));
      ctx.fillStyle = b.color;
      ctx.fillRect(xStart, by - Math.round(h * 0.5), b.length, h);
      ctx.fillStyle = b.coreColor;
      ctx.fillRect(xStart, by - Math.round(h * 0.24), b.length, Math.round(h * 0.48));
      // Scrolling pixel chevron bands
      const shift = Math.floor(performance.now() * 0.45) % 60;
      ctx.fillStyle = '#ffffff';
      for (let sx = xStart + shift; sx < xStart + b.length; sx += 60) {
        ctx.fillRect(sx, by - Math.round(h * 0.42), 14, Math.round(h * 0.84));
      }
      ctx.restore();
    }

    // Pixel-stepped Shockwaves (Hulk Thunderclap)
    for (const sw of this.shockwaves) {
      const a = Math.max(0, sw.life / sw.maxLife);
      const r = Math.round(sw.radius);
      const x = Math.round(sw.x);
      const y = Math.round(sw.y);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 8;
      ctx.strokeRect(x - r, y - Math.round(r * 0.72), r * 2, Math.round(r * 1.44));
      ctx.strokeStyle = sw.coreColor;
      ctx.lineWidth = 4;
      ctx.strokeRect(x - Math.round(r * 0.78), y - Math.round(r * 0.54), Math.round(r * 1.56), Math.round(r * 1.08));
      ctx.restore();
    }

    // Towering 16-bit Emerald Pillars (Julgamento de Doom)
    for (const pl of this.pillars) {
      if (pl.delay > 0) {
        const pulse = Math.floor(performance.now() / 45) % 2;
        ctx.fillStyle = pulse ? '#86efac' : '#15803d';
        ctx.fillRect(Math.round(pl.x - pl.width * 0.45), FLOOR_Y - 4, Math.round(pl.width * 0.9), 8);
        continue;
      }
      const pRatio = Math.max(0, pl.life / pl.maxLife);
      const fade = Math.min(1, pRatio * 2.1);
      const w = Math.round(pl.width * (0.65 + 0.35 * Math.sin(pRatio * Math.PI)));
      const x0 = Math.round(pl.x - w * 0.5);
      const topY = FLOOR_Y - 620;
      const beamH = 620;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.fillStyle = '#15803d';
      ctx.fillRect(x0 - 8, topY, w + 16, beamH);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(x0, topY, w, beamH);
      ctx.fillStyle = '#86efac';
      ctx.fillRect(Math.round(pl.x - w * 0.28), topY, Math.round(w * 0.56), beamH);
      ctx.fillStyle = '#ffffff';
      if (Math.floor(performance.now() / 40) % 2 === 0) {
        ctx.fillRect(Math.round(pl.x - w * 0.14), topY, Math.round(w * 0.28), beamH);
      }
      ctx.fillStyle = '#ecfdf5';
      ctx.fillRect(x0 - 16, FLOOR_Y - 22, w + 32, 22);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(x0 - 24, FLOOR_Y - 12, w + 48, 12);
      ctx.restore();
    }

    // Square pixel particles / sparks
    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      const s = Math.max(4, Math.round(pt.size * 1.4));
      ctx.fillRect(Math.round(pt.x - s * 0.5), Math.round(pt.y - s * 0.5), s, s);
      ctx.restore();
    }

    // Floating pixel callouts
    for (const ca of this.callouts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, ca.life * 1.8));
      ctx.textAlign = 'center';
      ctx.font = 'bold 20px monospace';
      ctx.fillStyle = '#050810';
      ctx.fillText(ca.text, Math.round(ca.x) + 3, Math.round(ca.y) + 3);
      ctx.fillStyle = ca.color;
      ctx.fillText(ca.text, Math.round(ca.x), Math.round(ca.y));
      ctx.restore();
    }
  }
}
