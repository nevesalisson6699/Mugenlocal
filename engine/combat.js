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

function colorWithOpacity(color, opacity) {
  const match = /^#([\da-f]{6})$/i.exec(color);
  if (!match) return `rgba(74, 222, 128, ${opacity})`;
  const value = Number.parseInt(match[1], 16);
  return `rgba(${value >> 16}, ${(value >> 8) & 255}, ${value & 255}, ${opacity})`;
}

function getBalancedDamage(attacker, move, isProjectile) {
  const moveKey = attacker.currentMoveKey;
  const isSuperMove =
    moveKey === 'super' ||
    attacker.state === STATE.ATTACK_SUPER ||
    move.kind === 'super_beam' ||
    move.kind === 'super_projectile' ||
    move.kind === 'seismic_slam' ||
    (move.kind === 'shockwave' && move.damage >= 200) ||
    move.kind === 'doom_pillars' ||
    move.kind === 'ultra_barrage' ||
    move.kind === 'shadow_clones';

  if (isSuperMove) {
    const multiplier = {
      super_beam: 0.74,
      super_projectile: 0.6,
      seismic_slam: 0.58,
      doom_pillars: 0.9,
      ultra_barrage: 0.74,
      shadow_clones: 0.95,
      shockwave: 0.6,
      blink_kick: 0.6,
    }[move.kind] || 0.72;
    return Math.max(1, Math.round(move.damage * multiplier));
  }

  if (moveKey === 'light' || attacker.state === STATE.ATTACK_LIGHT) {
    return Math.min(36, Math.max(26, Math.round(move.damage * 0.58)));
  }
  if (
    moveKey === 'heavy' || moveKey === 'medium' || moveKey === 'air' ||
    attacker.state === STATE.ATTACK_MEDIUM || attacker.state === STATE.ATTACK_HEAVY ||
    attacker.state === STATE.ATTACK_AIR
  ) {
    return Math.min(68, Math.max(52, Math.round(move.damage * 0.52)));
  }
  if (moveKey === 'special' || attacker.state === STATE.ATTACK_SPECIAL || isProjectile) {
    return Math.min(64, Math.max(46, Math.round(move.damage * 0.55)));
  }

  return Math.max(1, Math.round(move.damage * 0.62));
}

const COMBO_DAMAGE_SCALE = [1, 0.9, 0.78, 0.66, 0.55, 0.45];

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
    this.smokeClouds = [];
    this.slashes = [];
    this.impactBursts = [];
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
    this.smokeClouds = [];
    this.slashes = [];
    this.impactBursts = [];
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
    const origin = this._getCastPoint(owner);
    this.projectiles.push({
      owner,
      x: origin.x,
      y: origin.y,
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
    const origin = this._getCastPoint(owner);
    const activeTime = Math.max(0.9, ((move.active || 24) / 60) + 0.24);
    this.beams.push({
      owner,
      x: origin.x,
      y: origin.y,
      dir: owner.facing,
      length: 1450,
      height: 116,
      life: activeTime,
      maxLife: activeTime,
      color: move.beamColor || '#38bdf8',
      coreColor: move.beamCore || '#fef9c3',
      move,
      hitCooldown: 0,
      hitsLeft: move.hits || 8,
    });
    this.shakeAmount = Math.max(this.shakeAmount, 14);
  }

  _getCastPoint(owner) {
    const targetHeight = Math.max(125, Math.min(155, Math.round(owner.def.attributes.height * 1.08)));
    const metrics = spriteLoader.getDrawMetrics(owner.def.id, targetHeight);
    const width = metrics ? metrics.width : owner.def.attributes.width;
    const height = metrics ? metrics.height : owner.def.attributes.height;
    return {
      x: owner.x + owner.facing * Math.min(64, width * 0.34),
      y: owner.y - Math.max(52, height * 0.56),
    };
  }

  spawnShockwave(owner, move, visualOnly = false) {
    const x = owner.x + owner.facing * 72;
    const y = FLOOR_Y - 6;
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
      visualOnly,
      move,
    });
    this._spawnShockwaveSparks(x, y - 10, waveColor, 12);
    if (this.stage) {
      this.stage.spawnDust(x - 24, FLOOR_Y, -1, 10, `${waveColor}aa`);
      this.stage.spawnDust(x + 24, FLOOR_Y, 1, 10, `${waveColor}aa`);
    }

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
        hasAppeared: false,
        isShadowClone: true,
        move,
        isFinisher: idx === 2,
        color: '#38bdf8',
      });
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
    this.spawnShockwave(owner, move, true);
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

  _spawnShockwaveSparks(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const maxLife = 0.3 + Math.random() * 0.2;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 70,
        y,
        vx: (Math.random() - 0.5) * 180,
        vy: -200 - Math.random() * 300,
        size: 5 + Math.random() * 5,
        life: maxLife,
        maxLife,
        gravity: 420,
        color,
      });
    }
  }

  _spawnNinjaSmoke(x, y) {
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2 + Math.random() * 0.3;
      const speed = 16 + Math.random() * 46;
      const maxLife = 0.38 + Math.random() * 0.18;
      this.smokeClouds.push({
        x: x + Math.cos(angle) * 5,
        y: y + Math.sin(angle) * 4,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 16,
        size: 7 + Math.random() * 5,
        growth: 13 + Math.random() * 13,
        life: maxLife,
        maxLife,
        color: i % 3 === 0 ? '#cbd5e1' : '#f1f5f9',
      });
    }
  }

  _drawRasengan(ctx, x, y, t, facing, alpha) {
    const radius = 15 + Math.sin(t * 18) * 1.8;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;
    const core = ctx.createRadialGradient(-2, -2, 1, 0, 0, radius * 1.45);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.35, '#e0f2fe');
    core.addColorStop(0.68, 'rgba(56, 189, 248, 0.82)');
    core.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.42, 0, Math.PI * 2);
    ctx.fill();
    for (let ring = 0; ring < 2; ring++) {
      ctx.save();
      ctx.rotate(t * (ring ? -4.8 : 5.7) * facing + ring * 0.8);
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * (1.14 + ring * 0.23), radius * (0.44 + ring * 0.1), 0, -0.5, Math.PI * 1.65);
      ctx.strokeStyle = ring ? 'rgba(186, 230, 253, 0.88)' : 'rgba(34, 211, 238, 0.9)';
      ctx.lineWidth = ring ? 1.4 : 2;
      ctx.stroke();
      ctx.restore();
    }
    for (let i = 0; i < 6; i++) {
      const angle = t * 7 + i * (Math.PI * 2 / 6);
      const inner = radius * 1.35;
      const outer = inner + 4 + (i % 2) * 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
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

  _spawnMeleeSlash(x, y, dir, move, color) {
    this.slashes.push({
      x,
      y,
      dir,
      color,
      heavy: move.damage >= 80 || move.knockbackX >= 300,
      life: 0.2,
      maxLife: 0.2,
    });
    if (this.slashes.length > 10) this.slashes.shift();
  }

  applyHit(attacker, defender, move, defenderInput, isProjectile = false, customHitX = null, customHitY = null) {
    if (!defender || defender.invulnFrames > 0 || defender.hp <= 0) return false;

    const hitX = customHitX !== null ? customHitX : (attacker.x + defender.x) * 0.5;
    const hitY = customHitY !== null ? customHitY : defender.y - defender.def.attributes.height * 0.62;
    const comboScale = COMBO_DAMAGE_SCALE[Math.min(attacker.comboCount, COMBO_DAMAGE_SCALE.length - 1)];
    const baseDamage = getBalancedDamage(attacker, move, isProjectile);
    let dmg = Math.max(1, Math.round(baseDamage * comboScale));
    const isSpecialAttack =
      attacker.currentMoveKey === 'special' ||
      attacker.currentMoveKey === 'super' ||
      attacker.state === STATE.ATTACK_SPECIAL ||
      attacker.state === STATE.ATTACK_SUPER ||
      isProjectile;
    const isCounter = Boolean(
      defender.isAttacking &&
      defender.currentMove &&
      defender.stateFrame < defender.currentMove.startup
    );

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
      const chip = Math.max(1, Math.round(dmg * (isSpecialAttack ? 0.15 : 0.1)));
      defender.hp = Math.max(1, defender.hp - chip);
      defender.state = defenderInput && defenderInput.down ? STATE.BLOCK_CROUCH : STATE.BLOCK_STAND;
      defender.stateFrame = 0;
      defender.blockFlashFrames = 8;
      defender.stunFrames = move.blockstun || 10;
      defender.vx = attacker.facing * Math.min(180, (move.knockbackX || 160) * 0.45);
      attacker.addMeter((move.meterGain || 10) * 0.3, this.audio);
      defender.addMeter(3, this.audio);
      this.hitstopFrames = Math.max(this.hitstopFrames, Math.max(2, (move.hitstop || 4) - 1));
      const guardDir = defender.x >= attacker.x ? 1 : -1;
      this._spawnDirectionalSparks(hitX, hitY, guardDir, '#38bdf8', 12);
      this.callouts.push({ x: hitX, y: hitY - 26, text: 'BLOQUEADO', color: '#38bdf8', life: 0.55 });
      if (this.audio) this.audio.playSfx(isSpecialAttack || move.damage >= 80 ? 'blockHeavy' : 'blockLight');
      return true;
    }

    // Hulk heavy super-armor!
    if (!isProjectile && defender.hasSuperArmor) {
      dmg = Math.max(1, Math.round(dmg * 0.5));
      defender.hp = Math.max(0, defender.hp - dmg);
      attacker.totalDamageDealt += dmg;
      attacker.comboCount += 1;
      attacker.comboDamage += dmg;
      attacker.comboTimer = 1.35;
      attacker.maxCombo = Math.max(attacker.maxCombo, attacker.comboCount);
      defender.armorFlash = 1.0;
      defender.addMeter(5, this.audio);
      this.hitstopFrames = Math.max(this.hitstopFrames, 3);
      this.shakeAmount = Math.max(this.shakeAmount, 6);
      this._spawnSparks(hitX, hitY, '#86efac', 12);
      this.callouts.push({ x: hitX, y: hitY - 34, text: 'ARMOR!', color: '#4ade80', life: 0.65 });
      if (this.audio) this.audio.playSfx('hitHeavy');
      return true;
    }

    const isSuperMove =
      attacker.currentMoveKey === 'super' ||
      attacker.state === STATE.ATTACK_SUPER ||
      move.kind === 'super_beam' ||
      move.kind === 'super_projectile' ||
      move.kind === 'seismic_slam' ||
      (move.kind === 'shockwave' && move.damage >= 200) ||
      move.kind === 'doom_pillars' ||
      move.kind === 'ultra_barrage' ||
      move.kind === 'shadow_clones';
    const isSpecialMove = attacker.state === STATE.ATTACK_SPECIAL || isProjectile;
    const isHeavyKick = attacker.state === STATE.ATTACK_HEAVY || move.damage >= 80;

    // Normal hit application + crisp 3-frame solid white impact flash
    defender.hp = Math.max(0, defender.hp - dmg);
    defender.hitFlashFrames = 3;
    this.impactBursts.push({
      x: hitX,
      y: hitY,
      color: isSuperMove ? '#fef08a' : (isHeavyKick ? '#fbbf24' : '#ffffff'),
      life: 0.18,
      maxLife: 0.18,
    });
    if (this.impactBursts.length > 12) this.impactBursts.shift();
    if (!isProjectile) {
      this._spawnMeleeSlash(
        hitX,
        hitY,
        defender.x >= attacker.x ? 1 : -1,
        move,
        isSuperMove ? '#fef08a' : (isHeavyKick ? '#fbbf24' : '#ffffff')
      );
    }
    attacker.totalDamageDealt += dmg;
    attacker.comboCount += 1;
    attacker.comboDamage += dmg;
    attacker.comboTimer = 1.35;
    if (attacker.comboCount > attacker.maxCombo) attacker.maxCombo = attacker.comboCount;
    const comboBreak = attacker.comboCount >= 6 && !attacker.comboBreakTriggered;
    if (comboBreak) attacker.comboBreakTriggered = true;

    attacker.addMeter((move.meterGain || 0) * 0.72, this.audio);
    defender.addMeter(Math.round(dmg * 0.14), this.audio);

    const knockDir = defender.x >= attacker.x ? 1 : -1;
    defender.vx = knockDir * (comboBreak ? Math.max(520, move.knockbackX || 0) : (move.knockbackX || 200));
    if ((move.knockbackY || 0) < -120) {
      defender.vy = move.knockbackY;
      defender.y = Math.min(defender.y, FLOOR_Y - 2);
    }

    defender.currentMove = null;
    defender.currentMoveKey = null;
    defender.stateFrame = 0;

    if (dmg >= 100 || move.knockbackX >= 520 || comboBreak || defender.hp <= 0) {
      // Parabolic knockdown arc with tumbling rotation & single floor bounce
      defender.state = STATE.KNOCKDOWN;
      defender.knockBounced = false;
      defender.vy = Math.min(comboBreak ? Math.min(move.knockbackY || -300, -340) : (move.knockbackY || -240), -290);
      defender.y = Math.min(defender.y, FLOOR_Y - 2);
      if (comboBreak) {
        defender.invulnFrames = Math.max(defender.invulnFrames, 20);
        defender.x = Math.max(LEFT_WALL, Math.min(RIGHT_WALL, defender.x + knockDir * 42));
        attacker.x = Math.max(LEFT_WALL, Math.min(RIGHT_WALL, attacker.x - knockDir * 20));
      }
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

    if (isCounter) {
      this.callouts.push({ x: hitX, y: hitY - 42, text: 'COUNTER!', color: '#fb923c', life: 0.65 });
    }

    if (this.audio) {
      if (move.kind === 'super_projectile') {
        this.audio.playSfx('supernovaImpact');
      } else if (move.kind === 'super_beam' && !attacker.superBeamImpactPlayed) {
        attacker.superBeamImpactPlayed = true;
        this.audio.playSfx('superBeamImpact');
      } else if (move.kind === 'shockwave') {
        this.audio.playSfx('shockwaveImpact');
      } else if (move.projectile && move.projectile.shape === 'batarang') {
        this.audio.playSfx('batarangImpact');
      } else {
        this.audio.playSfx(isHeavyKick || isSpecialMove || isSuperMove ? 'hitHeavy' : 'hitLight');
      }
      if (isCounter) this.audio.playSfx('counter');
    }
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
      const origin = this._getCastPoint(b.owner);
      b.x = origin.x;
      b.y = origin.y;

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
      if (!sw.visualOnly && !sw.hasHit) {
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
        if (c.delay > 0 || !c.isShadowClone) continue;
      }
      if (c.isShadowClone && !c.hasAppeared) {
        c.hasAppeared = true;
        this._spawnNinjaSmoke(c.x, c.y - 44);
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
        if (c.isShadowClone) this._spawnNinjaSmoke(target.x, target.y - 64);
        if (c.isFinisher && this.audio) this.audio.playSfx('explosion');
      }
      if (c.life <= 0) {
        if (c.isShadowClone) this._spawnNinjaSmoke(c.x, c.y - 44);
        this.clones.splice(i, 1);
      }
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

    for (let i = this.smokeClouds.length - 1; i >= 0; i--) {
      const cloud = this.smokeClouds[i];
      cloud.x += cloud.vx * dt;
      cloud.y += cloud.vy * dt;
      cloud.vx *= 1 - Math.min(0.9, dt * 2.2);
      cloud.vy *= 1 - Math.min(0.9, dt * 2.2);
      cloud.size += cloud.growth * dt;
      cloud.life -= dt;
      if (cloud.life <= 0) this.smokeClouds.splice(i, 1);
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.impactBursts.length - 1; i >= 0; i--) {
      this.impactBursts[i].life -= dt;
      if (this.impactBursts[i].life <= 0) this.impactBursts.splice(i, 1);
    }

    // Floating callouts
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const ca = this.callouts[i];
      ca.y -= dt * 42;
      ca.life -= dt;
      if (ca.life <= 0) this.callouts.splice(i, 1);
    }
  }

  renderBeams(ctx) {
    ctx.imageSmoothingEnabled = false;
    const now = performance.now() * 0.001;
    for (const beam of this.beams) {
      const fade = Math.min(1, (beam.life / beam.maxLife) * 2.2);
      const xStart = beam.x;
      const xEnd = beam.x + beam.dir * beam.length;
      const halfHeight = beam.height * (0.36 + 0.04 * Math.sin(now * 28));
      const minX = Math.min(xStart, xEnd);
      const maxX = Math.max(xStart, xEnd);
      const body = ctx.createLinearGradient(0, beam.y - halfHeight, 0, beam.y + halfHeight);
      body.addColorStop(0, `${beam.color}24`);
      body.addColorStop(0.28, `${beam.color}bb`);
      body.addColorStop(0.5, '#ffffff');
      body.addColorStop(0.72, `${beam.color}bb`);
      body.addColorStop(1, `${beam.color}24`);

      ctx.save();
      ctx.globalAlpha = fade;
      ctx.beginPath();
      for (let i = 0; i <= 36; i++) {
        const p = i / 36;
        const x = minX + p * (maxX - minX);
        const wave = Math.sin(p * 18 + now * 22) * beam.height * 0.035;
        const y = beam.y - halfHeight + wave;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let i = 36; i >= 0; i--) {
        const p = i / 36;
        const x = minX + p * (maxX - minX);
        const wave = Math.sin(p * 18 + now * 22) * beam.height * 0.035;
        ctx.lineTo(x, beam.y + halfHeight + wave);
      }
      ctx.closePath();
      ctx.fillStyle = body;
      ctx.fill();

      ctx.beginPath();
      for (let i = 0; i <= 36; i++) {
        const p = i / 36;
        const x = minX + p * (maxX - minX);
        const wave = Math.sin(p * 22 + now * 26) * beam.height * 0.025;
        const y = beam.y - beam.height * 0.12 + wave;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let i = 36; i >= 0; i--) {
        const p = i / 36;
        const x = minX + p * (maxX - minX);
        const wave = Math.sin(p * 22 + now * 26) * beam.height * 0.025;
        ctx.lineTo(x, beam.y + beam.height * 0.12 + wave);
      }
      ctx.closePath();
      ctx.fillStyle = beam.coreColor;
      ctx.fill();

      for (let i = 0; i < 3; i++) {
        const progress = (now * 1.4 + i / 3) % 1;
        const x = xStart + beam.dir * progress * beam.length;
        ctx.globalAlpha = fade * 0.24;
        ctx.beginPath();
        ctx.ellipse(x, beam.y, 13, halfHeight * 0.82, 0, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      const pulse = 14 + Math.sin(now * 24) * 3;
      const originGlow = ctx.createRadialGradient(xStart, beam.y, 1, xStart, beam.y, pulse * 2.4);
      originGlow.addColorStop(0, '#ffffff');
      originGlow.addColorStop(0.3, beam.coreColor);
      originGlow.addColorStop(0.72, `${beam.color}aa`);
      originGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalAlpha = fade;
      ctx.fillStyle = originGlow;
      ctx.beginPath();
      ctx.arc(xStart, beam.y, pulse * 2.4, 0, Math.PI * 2);
      ctx.fill();

      const tipGlow = ctx.createRadialGradient(xEnd, beam.y, 1, xEnd, beam.y, halfHeight * 1.4);
      tipGlow.addColorStop(0, '#ffffff');
      tipGlow.addColorStop(0.36, beam.coreColor);
      tipGlow.addColorStop(0.78, `${beam.color}bb`);
      tipGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = tipGlow;
      ctx.beginPath();
      ctx.arc(xEnd, beam.y, halfHeight * 1.4, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < 9; i++) {
        const angle = now * 8 + i * (Math.PI * 2 / 9);
        const radius = 8 + (i % 3) * 5;
        const sx = xEnd + Math.cos(angle) * radius;
        const sy = beam.y + Math.sin(angle) * radius;
        ctx.globalAlpha = fade * (0.45 + 0.4 * Math.sin(now * 18 + i));
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(angle) * 5, sy + Math.sin(angle) * 5);
        ctx.strokeStyle = i % 2 ? beam.coreColor : '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  renderEntities(ctx) {
    ctx.imageSmoothingEnabled = false;
    for (const cloud of this.smokeClouds) {
      const fade = Math.max(0, cloud.life / cloud.maxLife);
      const puff = ctx.createRadialGradient(cloud.x, cloud.y, 0, cloud.x, cloud.y, cloud.size);
      puff.addColorStop(0, 'rgba(241, 245, 249, 0.68)');
      puff.addColorStop(0.58, 'rgba(203, 213, 225, 0.38)');
      puff.addColorStop(1, 'rgba(148, 163, 184, 0)');
      ctx.save();
      ctx.globalAlpha = fade * 0.72;
      ctx.fillStyle = puff;
      ctx.beginPath();
      ctx.arc(cloud.x, cloud.y, cloud.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Clones / Ultra afterimages (external spriteSheet or pixel fallback)
    for (const c of this.clones) {
      if (c.delay > 0) continue;
      const isShadowClone = c.isShadowClone === true;
      const animTime = performance.now() * 0.001;
      const targetHeight = Math.max(125, Math.min(155, Math.round(c.def.attributes.height * 1.08)));
      ctx.save();
      if (isShadowClone) {
        const opacity = 0.82 + 0.08 * (0.5 + 0.5 * Math.sin(animTime * 8));
        ctx.globalAlpha = opacity * Math.min(1, c.life / 0.18);
        const h = c.def.attributes.height;
        const w = c.def.attributes.width;
        const halo = ctx.createRadialGradient(0, -h * 0.52, 4, 0, -h * 0.52, h * 0.62);
        halo.addColorStop(0, 'rgba(125, 211, 252, 0.28)');
        halo.addColorStop(0.48, 'rgba(56, 189, 248, 0.17)');
        halo.addColorStop(0.82, 'rgba(251, 146, 60, 0.1)');
        halo.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.ellipse(0, -h * 0.52, w * 0.78, h * 0.57, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = Math.max(0.25, Math.min(0.88, c.life * 1.8));
      }
      ctx.translate(Math.round(c.x), Math.round(c.y));
      const cloneState = isShadowClone ? STATE.WALK_F : STATE.ATTACK_HEAVY;
      const drewExt = spriteLoader.drawSheetFrame(ctx, c.def.id, cloneState, animTime, 10, {
        facing: c.facing,
        tintColor: c.color,
        tintAlpha: isShadowClone ? 0.12 : 1,
        move: c.move,
        vx: c.facing * 260,
        auraColor: c.def.auraColor,
        superAuraColor: c.def.superAuraColor,
        targetHeight,
      });
      const drewIdle = !drewExt && spriteLoader.drawIdleSprite(ctx, c.def.id, cloneState, animTime, 10, {
        facing: c.facing,
        tintColor: c.color,
        tintAlpha: isShadowClone ? 0.12 : 1,
        targetHeight,
        accentColor: c.def.accentColor,
        auraColor: c.def.auraColor,
      });
      if (!drewExt && !drewIdle) {
        drawCharacterArt(ctx, c.def, {
          state: cloneState,
          animTime,
          facing: c.facing,
          vx: c.facing * 260,
          tintColor: isShadowClone ? null : c.color,
          superForm: !isShadowClone,
        });
      }
      if (isShadowClone && c.isFinisher) {
        this._drawRasengan(
          ctx,
          c.facing * (c.def.attributes.width * 0.72),
          -c.def.attributes.height * 0.68,
          animTime,
          c.facing,
          Math.min(1, c.life / 0.18),
        );
      }
      ctx.restore();
    }

    // Pixel-art Projectiles (Kamehameha wave)
    for (const pr of this.projectiles) {
      const px = Math.round(pr.x);
      const py = Math.round(pr.y);
      const r = Math.round(pr.radius);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.atan2(pr.vy || 0, pr.vx) + (pr.shape === 'batarang' ? performance.now() * 0.012 : 0));
      if (pr.shape === 'batarang') {
        ctx.beginPath();
        ctx.moveTo(-r * 1.5, 0);
        ctx.quadraticCurveTo(-r * 0.9, -r * 1.2, -r * 0.1, -r * 0.25);
        ctx.quadraticCurveTo(r * 0.45, -r * 1.15, r * 1.5, -r * 0.8);
        ctx.quadraticCurveTo(r * 1.15, 0, r * 1.5, r * 0.8);
        ctx.quadraticCurveTo(r * 0.45, r * 1.15, -r * 0.1, r * 0.25);
        ctx.quadraticCurveTo(-r * 0.9, r * 1.2, -r * 1.5, 0);
        ctx.closePath();
        ctx.fillStyle = pr.color;
        ctx.fill();
        ctx.strokeStyle = pr.coreColor;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (pr.move.kind === 'beam_projectile' && r <= 12) {
        const tail = Math.max(34, r * 5);
        const ray = ctx.createLinearGradient(-tail, 0, r * 1.2, 0);
        ray.addColorStop(0, `${pr.color}00`);
        ray.addColorStop(0.68, pr.color);
        ray.addColorStop(1, '#ffffff');
        ctx.strokeStyle = ray;
        ctx.lineWidth = Math.max(2, r * 1.3);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-tail, 0);
        ctx.lineTo(r * 1.2, 0);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-tail * 0.35, 0);
        ctx.lineTo(r, 0);
        ctx.stroke();
        const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.5);
        halo.addColorStop(0, '#ffffff');
        halo.addColorStop(0.35, pr.coreColor);
        halo.addColorStop(1, `${pr.color}00`);
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, r * 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const glowRadius = pr.tier === 'super' ? r * 1.8 : r * 1.45;
        const glow = ctx.createRadialGradient(-r * 0.2, -r * 0.25, 1, 0, 0, glowRadius);
        glow.addColorStop(0, '#ffffff');
        glow.addColorStop(0.24, pr.coreColor);
        glow.addColorStop(0.58, pr.color);
        glow.addColorStop(1, `${pr.color}00`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, glowRadius, 0, Math.PI * 2);
        ctx.fill();
        if (pr.tier === 'super') {
          for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.ellipse(0, 0, r * (1.25 + i * 0.18), r * (0.58 + i * 0.08), performance.now() * 0.001 * (i % 2 ? -1 : 1) + i, 0, Math.PI * 2);
            ctx.strokeStyle = i === 1 ? '#fef08a' : '#e9d5ff';
            ctx.globalAlpha = 0.7 - i * 0.16;
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
          for (let i = 0; i < 4; i++) {
            const angle = performance.now() * 0.003 + i * Math.PI / 2;
            const inner = r * 0.86;
            const outer = r * (1.36 + (i % 2) * 0.18);
            ctx.beginPath();
            ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
            ctx.quadraticCurveTo(
              Math.cos(angle + 0.16) * (r + 3),
              Math.sin(angle + 0.16) * (r + 3),
              Math.cos(angle + 0.28) * outer,
              Math.sin(angle + 0.28) * outer
            );
            ctx.strokeStyle = i % 2 ? '#fef08a' : '#e9d5ff';
            ctx.globalAlpha = 0.86;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    // Ground-hugging expanding shockwave rings.
    for (const sw of this.shockwaves) {
      const a = Math.max(0, sw.life / sw.maxLife);
      const r = Math.round(sw.radius);
      const x = Math.round(sw.x);
      const y = FLOOR_Y - 4;
      ctx.save();
      ctx.globalAlpha = a * 0.78;
      const fill = ctx.createRadialGradient(x, y, 0, x, y, r);
      fill.addColorStop(0, colorWithOpacity(sw.color, 0.2));
      fill.addColorStop(0.72, colorWithOpacity(sw.color, 0.1));
      fill.addColorStop(1, colorWithOpacity(sw.color, 0));
      ctx.beginPath();
      ctx.ellipse(x, y, r, Math.max(6, r * 0.18), 0, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();

      ctx.globalAlpha = a;
      const ring = ctx.createLinearGradient(x - r, y, x + r, y);
      ring.addColorStop(0, 'rgba(255,255,255,0)');
      ring.addColorStop(0.22, sw.color);
      ring.addColorStop(0.5, sw.coreColor);
      ring.addColorStop(0.78, sw.color);
      ring.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.beginPath();
      ctx.ellipse(x, y, r, Math.max(5, r * 0.16), 0, 0, Math.PI * 2);
      ctx.strokeStyle = ring;
      ctx.lineWidth = Math.max(3, 10 * a);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x, y + 2, r * 0.72, Math.max(3, r * 0.09), 0, 0, Math.PI * 2);
      ctx.strokeStyle = `${sw.coreColor}88`;
      ctx.lineWidth = Math.max(2, 4 * a);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x, y - 1, r * 1.06, Math.max(7, r * 0.2), 0, 0, Math.PI * 2);
      ctx.strokeStyle = colorWithOpacity(sw.coreColor, a * 0.45);
      ctx.lineWidth = 1.5;
      ctx.stroke();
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

    // Fine luminous streaks and soft particle cores.
    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      const speed = Math.hypot(pt.vx, pt.vy) || 1;
      const length = Math.min(12, Math.max(3, pt.size * 1.4));
      ctx.beginPath();
      ctx.moveTo(pt.x - (pt.vx / speed) * length * 0.5, pt.y - (pt.vy / speed) * length * 0.5);
      ctx.lineTo(pt.x + (pt.vx / speed) * length * 0.5, pt.y + (pt.vy / speed) * length * 0.5);
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 1.3;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(1, pt.size * 0.24), 0, Math.PI * 2);
      ctx.fillStyle = '#fff7ed';
      ctx.fill();
      ctx.restore();
    }

    for (const slash of this.slashes) {
      const progress = 1 - slash.life / slash.maxLife;
      const alpha = Math.max(0, 1 - progress);
      const reach = slash.heavy ? 58 : 42;
      ctx.save();
      ctx.globalAlpha = alpha * 0.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(slash.x, slash.y + slash.dir * 12);
      ctx.quadraticCurveTo(slash.x + slash.dir * reach * 0.45, slash.y - 22, slash.x + slash.dir * reach, slash.y - 3);
      ctx.strokeStyle = slash.color;
      ctx.lineWidth = slash.heavy ? 12 : 8;
      ctx.stroke();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(slash.x + slash.dir * 2, slash.y + slash.dir * 10);
      ctx.quadraticCurveTo(slash.x + slash.dir * reach * 0.48, slash.y - 20, slash.x + slash.dir * (reach - 2), slash.y - 4);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    for (const impact of this.impactBursts) {
      const progress = 1 - impact.life / impact.maxLife;
      const radius = 8 + progress * 24;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - progress);
      ctx.beginPath();
      ctx.arc(impact.x, impact.y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = impact.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(impact.x + Math.cos(angle) * radius * 0.68, impact.y + Math.sin(angle) * radius * 0.68);
        ctx.lineTo(impact.x + Math.cos(angle) * (radius + 7), impact.y + Math.sin(angle) * (radius + 7));
        ctx.strokeStyle = i % 2 ? '#ffffff' : impact.color;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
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
