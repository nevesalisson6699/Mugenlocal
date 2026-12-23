/**
 * MUGEN: BATTLEWORLD — Lutador (Máquina de estados, física, carga de energia,
 * animações procedurais vivas e hook de spriteSheet)
 */

import { FLOOR_Y, LEFT_WALL, RIGHT_WALL } from '../stages/battleworld.js';
import { spriteLoader } from './spriteLoader.js';
import {
  drawCharacterArt,
  drawRasenganOrb,
  drawKamehamehaCharge,
} from './charArt.js';

const METER_GAIN_SCALE = 0.62;

export const STATE = {
  IDLE: 'IDLE',
  WALK_F: 'WALK_F',
  WALK_B: 'WALK_B',
  DASH_F: 'DASH_F',
  DASH_B: 'DASH_B',
  CROUCH: 'CROUCH',
  JUMP: 'JUMP',
  CHARGE: 'CHARGE',
  ATTACK_LIGHT: 'ATTACK_LIGHT',
  ATTACK_MEDIUM: 'ATTACK_MEDIUM',
  ATTACK_HEAVY: 'ATTACK_HEAVY',
  ATTACK_AIR: 'ATTACK_AIR',
  ATTACK_SPECIAL: 'ATTACK_SPECIAL',
  ATTACK_SUPER: 'ATTACK_SUPER',
  BLOCK_STAND: 'BLOCK_STAND',
  BLOCK_CROUCH: 'BLOCK_CROUCH',
  HITSTUN: 'HITSTUN',
  KNOCKDOWN: 'KNOCKDOWN',
  GETUP: 'GETUP',
  KO: 'KO',
  VICTORY: 'VICTORY',
  DEFEAT: 'DEFEAT',
};

export class Fighter {
  constructor(def, playerIndex, spawnX, facing = 1) {
    this.def = def;
    this.playerIndex = playerIndex; // 0 = P1, 1 = P2
    this.x = spawnX;
    this.y = FLOOR_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;

    this.hp = def.attributes.maxHp;
    this.maxHp = def.attributes.maxHp;
    this.displayHp = def.attributes.maxHp;
    this.superMeter = 0; // 0..100
    this.roundsWon = 0;

    this.state = STATE.IDLE;
    this.stateFrame = 0;
    this.currentMoveKey = null;
    this.currentMove = null;
    this.currentMoveIsAntiAir = false;
    this.moveHasHit = false;
    this.moveHitCount = 0;
    this.moveLastHitFrame = -99;
    this.seismicSlamTriggered = false;
    this.superBeamImpactPlayed = false;

    this.stunFrames = 0;
    this.invulnFrames = 0;
    this.hitFlashFrames = 0;
    this.armorFlash = 0;
    this.superAuraTimer = 0;
    this.superErrorCooldown = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.comboDamage = 0;
    this.comboBreakTriggered = false;
    this.inputBuffer = { light: 0, heavy: 0, special: 0, super: 0, jump: 0 };
    this.lastInputPressIds = { light: 0, heavy: 0, special: 0, super: 0, jump: 0 };
    this.lastInputEdges = { light: false, heavy: false, special: false, super: false, jump: false };

    this.landingSquash = 0;
    this.chargeTimer = 0;
    this.chargeSfxCooldown = 0;
    this.knockBounced = false;
    this.blockFlashFrames = 0;
    this.isManualBlock = false;
    this.specialCooldown = 0;
    this.lastTapDir = 0;
    this.lastTapTimer = 0;
    this.dashTimer = 0;
    this.dashDir = 0;

    this.motionHistory = []; // last 18 direction tokens ('D', 'DF', 'F', 'N')
    this.afterimages = [];
    this.animTime = 0;
    this.dustCooldown = 0;

    // Match statistics
    this.totalDamageDealt = 0;
    this.maxCombo = 0;
    this.supersUsed = 0;
  }

  resetForRound(spawnX, facing) {
    this.x = spawnX;
    this.y = FLOOR_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = this.maxHp;
    this.displayHp = this.maxHp;
    this.state = STATE.IDLE;
    this.stateFrame = 0;
    this.currentMoveKey = null;
    this.currentMove = null;
    this.currentMoveIsAntiAir = false;
    this.moveHasHit = false;
    this.moveHitCount = 0;
    this.moveLastHitFrame = -99;
    this.seismicSlamTriggered = false;
    this.superBeamImpactPlayed = false;
    this.stunFrames = 0;
    this.invulnFrames = 0;
    this.hitFlashFrames = 0;
    this.armorFlash = 0;
    this.superAuraTimer = 0;
    this.superErrorCooldown = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.comboDamage = 0;
    this.comboBreakTriggered = false;
    this.inputBuffer = { light: 0, heavy: 0, special: 0, super: 0, jump: 0 };
    this.lastInputPressIds = { light: 0, heavy: 0, special: 0, super: 0, jump: 0 };
    this.lastInputEdges = { light: false, heavy: false, special: false, super: false, jump: false };
    this.landingSquash = 0;
    this.chargeTimer = 0;
    this.chargeSfxCooldown = 0;
    this.knockBounced = false;
    this.blockFlashFrames = 0;
    this.isManualBlock = false;
    this.specialCooldown = 0;
    this.lastTapDir = 0;
    this.lastTapTimer = 0;
    this.dashTimer = 0;
    this.dashDir = 0;
    this.motionHistory = [];
    this.afterimages = [];
    this.dustCooldown = 0;
  }

  get grounded() {
    return this.y >= FLOOR_Y - 0.5;
  }

  get isAttacking() {
    return (
      this.state === STATE.ATTACK_LIGHT ||
      this.state === STATE.ATTACK_MEDIUM ||
      this.state === STATE.ATTACK_HEAVY ||
      this.state === STATE.ATTACK_AIR ||
      this.state === STATE.ATTACK_SPECIAL ||
      this.state === STATE.ATTACK_SUPER
    );
  }

  get isBlocking() {
    return this.state === STATE.BLOCK_STAND || this.state === STATE.BLOCK_CROUCH;
  }

  get isActionable() {
    return (
      this.state === STATE.IDLE ||
      this.state === STATE.WALK_F ||
      this.state === STATE.WALK_B ||
      this.state === STATE.DASH_F ||
      this.state === STATE.DASH_B ||
      this.state === STATE.CROUCH ||
      this.state === STATE.CHARGE
    );
  }

  get hasSuperArmor() {
    if (!this.isAttacking || !this.currentMove || !this.currentMove.superArmor) return false;
    return this.stateFrame <= this.currentMove.startup + this.currentMove.active;
  }

  addMeter(amount, audio = null) {
    const prev = this.superMeter;
    this.superMeter = Math.max(0, Math.min(100, this.superMeter + amount * METER_GAIN_SCALE));
    if (prev < 100 && this.superMeter >= 100 && audio) {
      audio.playSfx('meterFull');
    }
  }

  getMoveDef(moveKey, isAntiAir = false) {
    const light = this.def.moves.light;
    const heavy = this.def.moves.heavy;

    if (moveKey === 'medium') {
      if (isAntiAir) {
        return {
          name: 'Antiaéreo',
          kind: 'melee',
          isAntiAir: true,
          startup: 5,
          active: 6,
          recovery: 14,
          damage: Math.round(heavy.damage * 0.84),
          chipDamage: 9,
          hitstun: 22,
          blockstun: 12,
          knockbackX: 190,
          knockbackY: -360,
          hitstop: 5,
          meterGain: 15,
          lungeSpeed: 190,
          hitbox: { x: 14, y: -146, w: 68, h: 78 },
          cancelInto: ['special', 'super'],
        };
      }
      if (this.def.moves.medium) return this.def.moves.medium;
      return {
        name: 'Chute Médio',
        kind: 'melee',
        startup: 6,
        active: 5,
        recovery: 11,
        damage: Math.round((light.damage + heavy.damage) * 0.5),
        chipDamage: 8,
        hitstun: 18,
        blockstun: 11,
        knockbackX: 235,
        knockbackY: -50,
        hitstop: 4,
        meterGain: 13,
        lungeSpeed: 290,
        hitbox: { x: 24, y: -92, w: Math.round((light.hitbox.w + heavy.hitbox.w) * 0.52), h: 42 },
        cancelInto: ['heavy', 'special', 'super'],
      };
    }

    const base = this.def.moves[moveKey];
    if (!base) return null;

    if (moveKey === 'light') {
      const baseCancels = Array.isArray(base.cancelInto) ? base.cancelInto : ['heavy', 'special', 'super'];
      const cancels = baseCancels.filter((c) => c !== 'medium');
      if (!cancels.includes('heavy')) cancels.unshift('heavy');
      return { ...base, lungeSpeed: base.lungeSpeed || 240, cancelInto: cancels };
    }
    if (moveKey === 'heavy') {
      const baseCancels = Array.isArray(base.cancelInto) ? base.cancelInto : ['special', 'super'];
      return { ...base, lungeSpeed: base.lungeSpeed || 430, cancelInto: baseCancels };
    }
    return base;
  }

  getPushbox() {
    const w = this.def.attributes.width * 0.82;
    const h = this.state === STATE.CROUCH || this.state === STATE.BLOCK_CROUCH
      ? this.def.attributes.height * 0.68
      : this.def.attributes.height * 0.92;
    return {
      x: this.x - w * 0.5,
      y: this.y - h,
      w,
      h,
    };
  }

  getHurtbox() {
    const w = this.def.attributes.width;
    const h =
      this.state === STATE.CROUCH || this.state === STATE.BLOCK_CROUCH
        ? this.def.attributes.height * 0.66
        : this.state === STATE.KNOCKDOWN || this.state === STATE.KO
          ? 44
          : this.def.attributes.height * 0.96;
    return {
      x: this.x - w * 0.5,
      y: this.y - h,
      w,
      h,
    };
  }

  getActiveHitbox() {
    if (!this.isAttacking || !this.currentMove) return null;
    if (this.currentMove.kind === 'beam_projectile' || this.currentMove.kind === 'super_beam' || this.currentMove.kind === 'super_projectile') return null;
    if (this.currentMove.kind === 'shadow_clones' || this.currentMove.kind === 'ultra_barrage') return null;
    if (this.currentMove.kind === 'shockwave' || this.currentMove.kind === 'doom_pillars') return null;

    const m = this.currentMove;
    if (this.stateFrame < m.startup || this.stateFrame >= m.startup + m.active) return null;

    const hb = m.hitbox;
    const x = this.facing === 1 ? this.x + hb.x : this.x - hb.x - hb.w;
    return {
      x,
      y: this.y + hb.y,
      w: hb.w,
      h: hb.h,
    };
  }

  _recordMotion(input) {
    const forward = this.facing === 1 ? input.right : input.left;
    const token = input.down && forward ? 'DF' : input.down ? 'D' : forward ? 'F' : 'N';
    this.motionHistory.push(token);
    if (this.motionHistory.length > 18) this.motionHistory.shift();
  }

  _didQuarterCircleForward() {
    let sawD = false;
    let sawDF = false;
    for (const tok of this.motionHistory) {
      if (tok === 'D') sawD = true;
      else if (sawD && tok === 'DF') sawDF = true;
      else if ((sawD || sawDF) && tok === 'F') return true;
    }
    return false;
  }

  startMove(moveKey, combat, audio, stage, opts = {}) {
    const isAntiAir = Boolean(opts.isAntiAir);
    const move = this.getMoveDef(moveKey, isAntiAir);
    if (!move) return false;
    if (moveKey === 'super' && this.superMeter < 100) return false;
    if (moveKey === 'special' && this.specialCooldown > 0) return false;

    this.currentMoveKey = moveKey;
    this.currentMove = move;
    this.currentMoveIsAntiAir = Boolean(move.isAntiAir);
    this.stateFrame = 0;
    this.moveHasHit = false;
    this.moveHitCount = 0;
    this.moveLastHitFrame = -99;
    this.seismicSlamTriggered = false;
    this.superBeamImpactPlayed = false;
    this.chargeTimer = 0;
    this.isManualBlock = false;
    if (this.inputBuffer[moveKey] !== undefined) this.inputBuffer[moveKey] = 0;
    if (moveKey === 'special') {
      this.inputBuffer.light = 0;
      this.inputBuffer.heavy = 0;
    } else if (moveKey === 'air') {
      this.inputBuffer.light = 0;
      this.inputBuffer.heavy = 0;
      this.inputBuffer.special = 0;
    }

    const map = {
      light: STATE.ATTACK_LIGHT,
      medium: STATE.ATTACK_MEDIUM,
      heavy: STATE.ATTACK_HEAVY,
      air: STATE.ATTACK_AIR,
      special: STATE.ATTACK_SPECIAL,
      super: STATE.ATTACK_SUPER,
    };
    this.state = map[moveKey];
    this.motionHistory = [];

    if (moveKey === 'super') {
      this.superMeter = 0;
      this.superAuraTimer = 1.9;
      this.supersUsed += 1;
      this.invulnFrames = Math.max(this.invulnFrames, move.startup + 8);
      this._pushAfterimage();
      if (stage) {
        stage.spawnDust(this.x - 20, FLOOR_Y, -1, 8, `${this.def.superAuraColor}cc`);
        stage.spawnDust(this.x + 20, FLOOR_Y, 1, 8, `${this.def.superAuraColor}cc`);
      }
      if (combat && combat.onSuperActivate) {
        combat.onSuperActivate(this, move);
      }
      if (audio) audio.playSfx('superFlash');
    } else if (moveKey === 'special') {
      this.specialCooldown = 1.1;
      this._pushAfterimage();
      if (combat && combat.onSpecialActivate) {
        combat.onSpecialActivate(this, move);
      }
      if (audio) audio.playSfx('energyCharge');
      if (stage) {
        stage.spawnDust(this.x - 18, FLOOR_Y, -1, 7, `${this.def.auraColor}aa`);
        stage.spawnDust(this.x + 18, FLOOR_Y, 1, 7, `${this.def.auraColor}aa`);
      }
    } else if (audio) {
      audio.playSfx(moveKey === 'light' ? 'swingLight' : 'swingHeavy');
    }
    return true;
  }

  _checkCancel(input, combat, audio, stage) {
    if (!this.moveHasHit || !this.currentMove || !this.currentMove.cancelInto) return false;
    const cancels = this.currentMove.cancelInto;

    if (input.superPressed && this.superMeter >= 100 && cancels.includes('super')) {
      return this.startMove('super', combat, audio, stage);
    }
    if ((input.specialPressed || (this._didQuarterCircleForward() && (input.lightPressed || input.heavyPressed))) && cancels.includes('special')) {
      return this.startMove('special', combat, audio, stage);
    }
    if (input.heavyPressed && cancels.includes('heavy')) {
      return this.startMove('heavy', combat, audio, stage);
    }
    return false;
  }

  _captureInputBuffer(input, dtFrames, canControl) {
    const presses = [
      ['light', 'lightPressed'],
      ['heavy', 'heavyPressed'],
      ['special', 'specialPressed'],
      ['super', 'superPressed'],
      ['jump', 'upPressed'],
    ];

    for (const [action, pressedKey] of presses) {
      this.inputBuffer[action] = Math.max(0, this.inputBuffer[action] - dtFrames);
      const pressed = Boolean(input && input[pressedKey]);
      const pressId = input && Number(input[`${action}PressId`]);
      const isNewPress = pressId > 0
        ? pressId !== this.lastInputPressIds[action]
        : pressed && !this.lastInputEdges[action];

      if (pressId > 0) this.lastInputPressIds[action] = pressId;
      this.lastInputEdges[action] = pressed;
      if (canControl && pressed && isNewPress) this.inputBuffer[action] = 6;
    }
  }

  update(dt, input, opponent, stage, combat, audio, canControl) {
    const dtFrames = dt * 60;
    this.animTime += dt;
    this.stateFrame += dtFrames;
    this._captureInputBuffer(input, dtFrames, canControl);
    const commandInput = input ? {
      ...input,
      lightPressed: this.inputBuffer.light > 0,
      heavyPressed: this.inputBuffer.heavy > 0,
      specialPressed: this.inputBuffer.special > 0,
      superPressed: this.inputBuffer.super > 0,
      upPressed: this.inputBuffer.jump > 0,
      up: Boolean(input.up || this.inputBuffer.jump > 0),
    } : input;
    if (canControl && commandInput && commandInput.superPressed && this.superMeter < 100 && this.superErrorCooldown <= 0) {
      if (audio) audio.playSfx('error');
      this.superErrorCooldown = 0.3;
    }

    // Smooth trailing HP bar
    if (this.displayHp > this.hp) {
      this.displayHp = Math.max(this.hp, this.displayHp - dt * 290);
    } else {
      this.displayHp = this.hp;
    }

    if (this.invulnFrames > 0) this.invulnFrames = Math.max(0, this.invulnFrames - dtFrames);
    if (this.hitFlashFrames > 0) this.hitFlashFrames = Math.max(0, this.hitFlashFrames - dtFrames);
    if (this.blockFlashFrames > 0) this.blockFlashFrames = Math.max(0, this.blockFlashFrames - dtFrames);
    if (this.armorFlash > 0) this.armorFlash = Math.max(0, this.armorFlash - dt * 6);
    if (this.superAuraTimer > 0) this.superAuraTimer = Math.max(0, this.superAuraTimer - dt);
    if (this.superErrorCooldown > 0) this.superErrorCooldown = Math.max(0, this.superErrorCooldown - dt);
    if (this.landingSquash > 0) this.landingSquash = Math.max(0, this.landingSquash - dt * 10);
    if (this.dustCooldown > 0) this.dustCooldown -= dt;
    if (this.chargeSfxCooldown > 0) this.chargeSfxCooldown -= dt;
    if (this.specialCooldown > 0) this.specialCooldown = Math.max(0, this.specialCooldown - dt);
    if (this.lastTapTimer > 0) {
      this.lastTapTimer = Math.max(0, this.lastTapTimer - dt);
      if (this.lastTapTimer === 0) this.lastTapDir = 0;
    }

    // Drop combo scaling as soon as the opponent regains control.
    if (this.comboTimer > 0) {
      const recoveredStates = [
        STATE.IDLE, STATE.WALK_F, STATE.WALK_B, STATE.CROUCH,
        STATE.BLOCK_STAND, STATE.BLOCK_CROUCH, STATE.CHARGE,
      ];
      if (opponent && opponent.grounded && recoveredStates.includes(opponent.state)) {
        this.comboTimer = 0;
        this.comboCount = 0;
        this.comboDamage = 0;
        this.comboBreakTriggered = false;
      } else {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) {
          this.comboCount = 0;
          this.comboDamage = 0;
          this.comboBreakTriggered = false;
        }
      }
    }

    // Fade afterimages
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 3.8;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }

    // Auto-face opponent when idle/walking/crouching/charging/manual blocking
    if (opponent && this.grounded && (this.isActionable || (this.isBlocking && this.stunFrames <= 0)) && Math.abs(opponent.x - this.x) > 8) {
      this.facing = opponent.x >= this.x ? 1 : -1;
    }

    // Record directional input for quarter-circle-forward (↓ →)
    if (canControl && input) {
      this._recordMotion(input);
    }

    // State-specific logic
    if (this.state === STATE.KO) {
      this.chargeTimer = 0;
      this.currentMove = null;
      this.currentMoveKey = null;
      this.vx *= this.grounded ? 0.72 : 0.985;
      this._applyPhysics(dt, stage, audio);
      if (this.grounded) {
        this.y = FLOOR_Y;
        this.vy = 0;
      }
      return;
    }

    if (this.state === STATE.VICTORY || this.state === STATE.DEFEAT) {
      this.vx *= 0.85;
      this.chargeTimer = 0;
      this._applyPhysics(dt, stage, audio);
      return;
    }

    if (this.state === STATE.HITSTUN) {
      this.chargeTimer = 0;
      this.isManualBlock = false;
      this.stunFrames -= dtFrames;
      this.vx *= this.grounded ? 0.86 : 0.985;
      if (this.stunFrames <= 0) {
        this.state = this.grounded ? STATE.IDLE : STATE.JUMP;
        this.stateFrame = 0;
      }
      this._applyPhysics(dt, stage, audio);
      return;
    }

    if (this.state === STATE.BLOCK_STAND || this.state === STATE.BLOCK_CROUCH) {
      this.chargeTimer = 0;
      if (this.stunFrames > 0) {
        this.stunFrames = Math.max(0, this.stunFrames - dtFrames);
        this.vx *= this.grounded ? 0.84 : 0.985;
        this._applyPhysics(dt, stage, audio);
        return;
      } else if (canControl && commandInput && commandInput.block && this.grounded) {
        // Stay actively guarding while holding the dedicated Defense key (I)
        this.state = commandInput.down ? STATE.BLOCK_CROUCH : STATE.BLOCK_STAND;
        this.isManualBlock = true;
        this.vx *= 0.72;
        this._applyPhysics(dt, stage, audio);
        return;
      } else {
        this.isManualBlock = false;
        this.state = this.grounded ? STATE.IDLE : STATE.JUMP;
        this.stateFrame = 0;
      }
    }

    if (this.state === STATE.KNOCKDOWN) {
      this.chargeTimer = 0;
      this.vx *= 0.88;
      this._applyPhysics(dt, stage, audio);
      if (this.grounded && this.stateFrame > 36) {
        this.state = STATE.GETUP;
        this.stateFrame = 0;
        this.invulnFrames = 24;
        this.knockBounced = false;
      }
      return;
    }

    if (this.state === STATE.GETUP) {
      this.vx = 0;
      if (this.stateFrame >= 16) {
        this.state = STATE.IDLE;
        this.stateFrame = 0;
      }
      this._applyPhysics(dt, stage, audio);
      return;
    }

    if (this.isAttacking && this.currentMove) {
      this._updateAttackState(dt, commandInput, opponent, stage, combat, audio, canControl);
      this._applyPhysics(dt, stage, audio);
      return;
    }

    // Standard controllable states
    if (canControl && input) {
      const forward = this.facing === 1 ? commandInput.right : commandInput.left;
      const backward = this.facing === 1 ? commandInput.left : commandInput.right;
      const qcf = this._didQuarterCircleForward();

      if (this.grounded) {
        // Active double-tap Dash state (can cancel into attacks or jump!)
        if (this.dashTimer > 0 && (this.state === STATE.DASH_F || this.state === STATE.DASH_B)) {
          this.dashTimer = Math.max(0, this.dashTimer - dt);
          if (commandInput.superPressed && this.superMeter >= 100) {
            this.dashTimer = 0;
            this.startMove('super', combat, audio, stage);
          } else if (commandInput.specialPressed) {
            this.dashTimer = 0;
            this.startMove('special', combat, audio, stage);
          } else if (commandInput.heavyPressed) {
            this.dashTimer = 0;
            this.startMove('heavy', combat, audio, stage);
          } else if (commandInput.lightPressed) {
            this.dashTimer = 0;
            this.startMove('light', combat, audio, stage);
          } else if (commandInput.block) {
            this.dashTimer = 0;
            this.state = commandInput.down ? STATE.BLOCK_CROUCH : STATE.BLOCK_STAND;
            this.stateFrame = 0;
            this.stunFrames = 0;
            this.isManualBlock = true;
            this.chargeTimer = 0;
            this.vx *= 0.65;
          } else if (commandInput.up) {
            this.inputBuffer.jump = 0;
            this.dashTimer = 0;
            this.vy = this.def.attributes.jumpVelocity;
            this.vx = this.dashDir * this.def.attributes.walkSpeed * 1.35;
            this.state = STATE.JUMP;
            this.stateFrame = 0;
            if (audio) audio.playSfx('jump');
            if (stage) stage.spawnDust(this.x, FLOOR_Y, -this.dashDir, 8);
          } else {
            const mult = this.state === STATE.DASH_F ? 2.35 : 1.95;
            this.vx = this.dashDir * this.def.attributes.walkSpeed * mult;
            if (Math.floor(this.stateFrame) % 2 === 0) this._pushAfterimage();
            if (this.dustCooldown <= 0 && stage) {
              stage.spawnDust(this.x - this.dashDir * 20, FLOOR_Y, -this.dashDir, 5, `${this.def.auraColor}cc`);
              this.dustCooldown = 0.08;
            }
            if (this.dashTimer <= 0) {
              this.state = STATE.IDLE;
              this.vx *= 0.45;
            }
          }
        } else {
          // Double-tap direction detection for fast forward/backward dash
          const tapDir = commandInput.rightPressed ? 1 : commandInput.leftPressed ? -1 : 0;
          if (tapDir !== 0 && tapDir === this.lastTapDir && this.lastTapTimer > 0) {
            const isDashForward = tapDir === this.facing;
            this.state = isDashForward ? STATE.DASH_F : STATE.DASH_B;
            this.stateFrame = 0;
            this.dashDir = tapDir;
            this.dashTimer = 0.24;
            this.lastTapDir = 0;
            this.lastTapTimer = 0;
            this.vx = tapDir * this.def.attributes.walkSpeed * (isDashForward ? 2.35 : 1.95);
            this._pushAfterimage();
            if (audio) audio.playSfx('dash');
            if (stage) stage.spawnDust(this.x - tapDir * 22, FLOOR_Y, -tapDir, 12, '#e2e8f0');
          } else {
            if (tapDir !== 0) {
              this.lastTapDir = tapDir;
              this.lastTapTimer = 0.24;
            }

            // Super priority
            if (commandInput.superPressed && this.superMeter >= 100) {
              this.startMove('super', combat, audio, stage);
            } else if (commandInput.specialPressed || (qcf && (commandInput.lightPressed || commandInput.heavyPressed))) {
              this.startMove('special', combat, audio, stage);
            } else if (commandInput.heavyPressed) {
              this.startMove('heavy', combat, audio, stage);
            } else if (commandInput.lightPressed) {
              this.startMove('light', combat, audio, stage);
            } else if (commandInput.block) {
              this.state = commandInput.down ? STATE.BLOCK_CROUCH : STATE.BLOCK_STAND;
              this.stateFrame = 0;
              this.stunFrames = 0;
              this.isManualBlock = true;
              this.chargeTimer = 0;
              this.vx *= 0.65;
            } else if (commandInput.charge) {
              this.state = STATE.CHARGE;
              this.vx *= 0.65;
              this.chargeTimer += dt;
              this.addMeter(36 * dt, audio);
              if (this.chargeSfxCooldown <= 0 && this.superMeter < 100 && audio) {
                audio.playSfx('chargeLoop');
                this.chargeSfxCooldown = 0.24;
              }
            } else if (commandInput.up) {
              this.inputBuffer.jump = 0;
              this.chargeTimer = 0;
              this.vy = this.def.attributes.jumpVelocity;
              this.vx = forward
                ? this.def.attributes.walkSpeed * this.facing * 1.05
                : backward
                  ? -this.def.attributes.walkSpeed * this.facing * 0.92
                  : 0;
              this.state = STATE.JUMP;
              this.stateFrame = 0;
              if (audio) audio.playSfx('jump');
              if (stage) stage.spawnDust(this.x, FLOOR_Y, 0, 7);
            } else if (commandInput.down) {
              this.chargeTimer = 0;
              this.vx = 0;
              this.state = STATE.CROUCH;
            } else if (forward) {
              this.chargeTimer = 0;
              this.vx = this.def.attributes.walkSpeed * this.facing;
              this.state = STATE.WALK_F;
              if (this.dustCooldown <= 0 && stage) {
                stage.spawnDust(this.x - this.facing * 18, FLOOR_Y, -this.facing, 4);
                if (audio) audio.playSfx('step');
                this.dustCooldown = 0.14;
              }
              if (this.def.attributes.afterimageDash && Math.floor(this.stateFrame) % 6 === 0) {
                this._pushAfterimage();
              }
            } else if (backward) {
              this.chargeTimer = 0;
              this.vx = -this.def.attributes.walkSpeed * 0.78 * this.facing;
              this.state = STATE.WALK_B;
              if (this.dustCooldown <= 0 && stage) {
                stage.spawnDust(this.x + this.facing * 16, FLOOR_Y, this.facing, 3);
                this.dustCooldown = 0.17;
              }
            } else {
              this.chargeTimer = 0;
              this.vx = 0;
              this.state = STATE.IDLE;
            }
          }
        }
      } else {
        this.chargeTimer = 0;
        // Air attack
        if (commandInput.lightPressed || commandInput.heavyPressed || commandInput.specialPressed) {
          this.startMove('air', combat, audio, stage);
        }
      }
    } else {
      this.chargeTimer = 0;
      this.vx *= 0.85;
      if (this.grounded) this.state = STATE.IDLE;
    }

    this._applyPhysics(dt, stage, audio);
  }

  _updateAttackState(dt, input, opponent, stage, combat, audio, canControl) {
    const m = this.currentMove;
    const total = m.startup + m.active + m.recovery;
    const f = Math.floor(this.stateFrame);

    // Hit cancel check
    if (canControl && input && this._checkCancel(input, combat, audio, stage)) {
      return;
    }

    // Special / Super move specific triggers
    if ((m.kind === 'beam_projectile' || m.kind === 'super_projectile') && !this.moveHasHit && f >= m.startup) {
      this.moveHasHit = true;
      combat.spawnProjectile(this, m);
      if (audio) {
        audio.playSfx(
          m.kind === 'super_projectile'
            ? 'supernovaLaunch'
            : m.projectile && m.projectile.shape === 'batarang'
              ? 'batarang'
              : 'kiShot'
        );
      }
      if (stage) stage.spawnDust(this.x - this.facing * 18, FLOOR_Y, -this.facing, 8, `${m.projectile.color}aa`);
    } else if (m.kind === 'super_beam' && !this.moveHasHit && f >= m.startup) {
      this.moveHasHit = true;
      combat.spawnBeam(this, m);
      if (audio) audio.playSfx('superBeamRoar');
    } else if (m.kind === 'dash_orb') {
      if (f === m.startup && audio) audio.playSfx('rasengan');
      if (f >= m.startup && f < m.startup + m.active) {
        this.vx = this.facing * (m.dashSpeed || 620);
        if (f % 3 === 0) this._pushAfterimage();
      } else {
        this.vx *= 0.78;
      }
    } else if (m.kind === 'blink_kick') {
      if (f === m.startup - 3 && opponent) {
        this._pushAfterimage();
        if (audio) audio.playSfx('teleport');
      }
      if (f >= m.startup && f < m.startup + m.active) {
        this.vx = this.facing * (m.dashSpeed || 760);
        if (f % 2 === 0) this._pushAfterimage();
      } else {
        this.vx *= 0.78;
      }
    } else if (m.kind === 'shockwave' && !this.moveHasHit && f >= m.startup) {
      this.moveHasHit = true;
      combat.spawnShockwave(this, m);
      if (audio) audio.playSfx(this.currentMoveKey === 'super' ? 'shockwaveLaunch' : 'thunderclap');
      if (stage) stage.spawnDust(this.x + this.facing * 35, FLOOR_Y, this.facing, 12, `${m.shockwaveColor || '#86efac'}aa`);
    } else if (m.kind === 'shadow_clones' && !this.moveHasHit && f >= m.startup) {
      this.moveHasHit = true;
      combat.spawnShadowClones(this, opponent, m);
      if (audio) audio.playSfx('rasengan');
    } else if (m.kind === 'seismic_slam') {
      if (f < m.startup) {
        if (f === 2) {
          this.vy = -560;
          this.vx = this.facing * 260;
          if (audio) audio.playSfx('jump');
        }
      } else if (f >= m.startup && !this.seismicSlamTriggered) {
        this.seismicSlamTriggered = true;
        this.vy = 420;
        this.vx = 0;
        combat.triggerSeismicSlam(this, m, stage);
        if (audio) audio.playSfx('seismicSlam');
      } else {
        this.vx *= 0.8;
      }
    } else if (m.kind === 'ultra_barrage' && !this.moveHasHit && f >= m.startup) {
      this.moveHasHit = true;
      combat.spawnUltraBarrage(this, opponent, m);
      if (audio) audio.playSfx('teleport');
    } else if (m.kind === 'doom_pillars' && !this.moveHasHit && f >= m.startup) {
      this.moveHasHit = true;
      combat.spawnDoomPillars(this, opponent, m);
      if (audio) audio.playSfx('shockwaveLaunch');
    } else if (m.kind === 'melee' && this.grounded) {
      // Synced physical lunge right as active hitbox turns on
      if (f < m.startup) {
        this.vx *= 0.65;
      } else if (f >= m.startup && f < m.startup + Math.min(4, m.active)) {
        this.vx = this.facing * (m.lungeSpeed || 220);
        if (this.state === STATE.ATTACK_HEAVY && f === m.startup) {
          this._pushAfterimage();
          if (stage) stage.spawnDust(this.x - this.facing * 14, FLOOR_Y, -this.facing, 6);
          if (combat && opponent && Math.abs(opponent.x - this.x) < 260) {
            combat.shakeAmount = Math.max(combat.shakeAmount, 5);
          }
        }
      } else {
        this.vx *= 0.72;
      }
    } else if (this.state === STATE.ATTACK_SUPER && f % 4 === 0 && f < m.startup + 16) {
      this._pushAfterimage();
    } else if (this.grounded) {
      this.vx *= 0.72;
    }

    if (this.stateFrame >= total || (this.state === STATE.ATTACK_AIR && this.grounded && this.stateFrame > 4)) {
      const missedBasicMove = !this.moveHasHit &&
        ['light', 'medium', 'heavy', 'air'].includes(this.currentMoveKey);
      if (missedBasicMove && audio) {
        audio.playSfx(this.currentMoveKey === 'light' ? 'whiffLight' : 'whiffHeavy');
      }
      this.currentMove = null;
      this.currentMoveKey = null;
      this.currentMoveIsAntiAir = false;
      this.state = this.grounded ? STATE.IDLE : STATE.JUMP;
      this.stateFrame = 0;
    }
  }

  _pushAfterimage() {
    this.afterimages.push({
      x: this.x,
      y: this.y,
      facing: this.facing,
      state: this.state,
      alpha: 0.55,
      color: this.def.auraColor,
    });
    if (this.afterimages.length > 6) this.afterimages.shift();
  }

  _applyPhysics(dt, stage, audio) {
    const wasAirborne = !this.grounded;
    const prevVy = this.vy;
    this.x += this.vx * dt;
    this.vy += this.def.attributes.gravity * dt;
    this.y += this.vy * dt;

    if (this.x < LEFT_WALL) {
      this.x = LEFT_WALL;
      if (this.vx < 0) this.vx = 0;
    } else if (this.x > RIGHT_WALL) {
      this.x = RIGHT_WALL;
      if (this.vx > 0) this.vx = 0;
    }

    if (this.y >= FLOOR_Y) {
      this.y = FLOOR_Y;
      if (wasAirborne && this.state === STATE.KNOCKDOWN && !this.knockBounced && Math.abs(prevVy) > 180) {
        // Realistic single knockdown bounce on floor impact
        this.vy = -Math.min(260, Math.abs(prevVy) * 0.36);
        this.knockBounced = true;
        if (audio) audio.playSfx('land');
        if (stage) stage.spawnDust(this.x, FLOOR_Y, 0, 10, '#cbd5e1');
        return;
      }

      this.vy = 0;
      if (wasAirborne) {
        this.landingSquash = 1.0;
        if (audio) audio.playSfx(this.def.id === 'hulk' ? 'landHeavy' : 'land');
        if (stage) {
          const dustN = this.def.id === 'hulk' ? 9 : 5;
          stage.spawnDust(this.x - 14, FLOOR_Y, -1, dustN);
          stage.spawnDust(this.x + 14, FLOOR_Y, 1, dustN);
        }
        if (this.state === STATE.JUMP || this.state === STATE.ATTACK_AIR) {
          this.state = STATE.IDLE;
          this.currentMove = null;
          this.currentMoveKey = null;
          this.currentMoveIsAntiAir = false;
          this.stateFrame = 0;
        }
      }
    }
  }

  render(ctx) {
    ctx.imageSmoothingEnabled = false;
    if (this.def.spriteSheet && this.def.spriteSheet.url) {
      spriteLoader.registerInline(this.def);
    }

    // Soft oval shadow shrinks and fades as the fighter rises.
    const heightOffGround = Math.max(0, FLOOR_Y - this.y);
    const shadowScale = Math.max(0.28, 1 - heightOffGround / 420);
    const shadowWidth = this.def.attributes.width * 0.68 * shadowScale;
    const shadowOpacity = Math.max(0.06, 0.38 * (1 - heightOffGround / 500));
    const shadow = ctx.createRadialGradient(this.x, FLOOR_Y, 0, this.x, FLOOR_Y, shadowWidth);
    shadow.addColorStop(0, `rgba(0, 0, 0, ${shadowOpacity})`);
    shadow.addColorStop(0.7, `rgba(0, 0, 0, ${shadowOpacity * 0.48})`);
    shadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.ellipse(this.x, FLOOR_Y + 1, shadowWidth, 4.5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pixelated afterimage trail
    const targetH = Math.max(125, Math.min(155, Math.round(this.def.attributes.height * 1.08)));
    for (const img of this.afterimages) {
      ctx.save();
      ctx.globalAlpha = img.alpha * 0.62;
      ctx.translate(Math.round(img.x), Math.round(img.y));
      const drawnExt = spriteLoader.drawSheetFrame(ctx, this.def.id, img.state, this.animTime, 0, {
        facing: img.facing,
        targetHeight: targetH,
      });
      const drawnIdle = !drawnExt && spriteLoader.drawIdleSprite(ctx, this.def.id, img.state, this.animTime, 0, {
        facing: img.facing,
        targetHeight: targetH,
        vy: this.vy,
        accentColor: this.def.accentColor,
        auraColor: this.def.auraColor,
        superAuraColor: this.def.superAuraColor,
      });
      if (!drawnExt && !drawnIdle) {
        drawCharacterArt(ctx, this.def, {
          state: img.state,
          animTime: this.animTime,
          facing: img.facing,
          superForm: false,
        });
      }
      ctx.restore();
    }

    // Multi-layer Pixel Energy Aura (Special / Super / Charge / MAX)
    const isCharging = this.state === STATE.CHARGE;
    const isSuper = this.superAuraTimer > 0 || this.state === STATE.ATTACK_SUPER;
    const isReady = this.superMeter >= 100 &&
      this.state !== STATE.KO &&
      this.state !== STATE.DEFEAT &&
      this.state !== STATE.VICTORY &&
      !isCharging &&
      !isSuper;
    const showAura =
      isCharging ||
      isSuper ||
      isReady;

    if (showAura) {
      const auraCol = isSuper || isReady || (isCharging && this.superMeter >= 85)
        ? this.def.superAuraColor
        : this.def.auraColor;
      const power = isReady
        ? 0.34 + 0.08 * (0.5 + 0.5 * Math.sin(this.animTime * 5))
        : isSuper
          ? 1.28
          : isCharging
            ? 0.85 + Math.min(0.45, this.chargeTimer * 0.25) + (this.superMeter / 100) * 0.22
            : 0.85;
      this._drawAura(ctx, auraCol, power, isCharging, isReady);
    }

    const drawBlockShield = this.isBlocking;
    if (drawBlockShield) this._drawBlockShield(ctx);

    // Crisp 2-frame solid white impact flash or Hulk green super-armor flash
    const flashColor =
      this.hitFlashFrames > 0
        ? '#ffffff'
        : this.armorFlash > 0.1
          ? '#86efac'
          : null;
    const spriteTint = flashColor || (drawBlockShield ? 'rgba(0, 0, 0, 0)' : null);

    ctx.save();
    if (this.invulnFrames > 0 && Math.floor(this.animTime * 24) % 2 === 0) {
      ctx.globalAlpha = 0.58;
    }
    ctx.translate(Math.round(this.x), Math.round(this.y));
    const drewExternal = spriteLoader.drawSheetFrame(ctx, this.def.id, this.state, this.animTime, this.stateFrame, {
      facing: this.facing,
      tintColor: spriteTint,
      move: this.currentMove,
      vx: this.vx,
      vy: this.vy,
      grounded: this.grounded,
      landingSquash: this.landingSquash,
      auraColor: this.def.auraColor,
      superAuraColor: this.def.superAuraColor,
      blockFlashFrames: this.blockFlashFrames,
      targetHeight: targetH,
    });
    const drewIdle = !drewExternal && spriteLoader.drawIdleSprite(ctx, this.def.id, this.state, this.animTime, this.stateFrame, {
      facing: this.facing,
      tintColor: spriteTint,
      targetHeight: targetH,
      vy: this.vy,
      vx: this.vx,
      grounded: this.grounded,
      walkSpeed: this.def.attributes.walkSpeed,
      accentColor: this.def.accentColor,
      auraColor: this.def.auraColor,
      superAuraColor: this.def.superAuraColor,
      move: this.currentMove,
      moveKey: this.currentMoveKey,
      isAntiAir: this.currentMoveIsAntiAir,
      landingSquash: this.landingSquash,
      chargeTimer: this.chargeTimer,
      superMeter: this.superMeter,
      blockFlashFrames: this.blockFlashFrames,
    });
    if (!drewExternal && !drewIdle) {
      drawCharacterArt(ctx, this.def, {
        state: this.state,
        animTime: this.animTime,
        stateFrame: this.stateFrame,
        facing: this.facing,
        vx: this.vx,
        vy: this.vy,
        tintColor: spriteTint,
        superForm: isSuper,
      });
    }

    // Special attack hand effects (Kamehameha pixel charge / Rasengan pixel orb)
    if (this.state === STATE.ATTACK_SPECIAL && this.currentMove) {
      ctx.scale(this.facing, 1);
      if (this.currentMove.kind === 'beam_projectile' && this.stateFrame < this.currentMove.startup + 8) {
        drawKamehamehaCharge(ctx, 42, -78, 16 + Math.sin(this.animTime * 40) * 4, this.animTime);
      } else if (this.currentMove.kind === 'dash_orb') {
        drawRasenganOrb(ctx, 48, -76, 20 + Math.sin(this.animTime * 45) * 3, this.animTime);
      }
    }
    if (
      this.state === STATE.ATTACK_SUPER &&
      this.currentMove?.kind === 'shadow_clones' &&
      this.stateFrame < this.currentMove.startup
    ) {
      ctx.save();
      ctx.scale(this.facing, 1);
      drawRasenganOrb(ctx, 48, -76, 17 + Math.sin(this.animTime * 38) * 2.5, this.animTime);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawBlockShield(ctx) {
    const crouching = this.state === STATE.BLOCK_CROUCH;
    const radius = this.def.attributes.height * (crouching ? 0.34 : 0.38);
    const centerX = this.def.attributes.width * 0.28;
    const centerY = -this.def.attributes.height * (crouching ? 0.47 : 0.58);
    const start = -Math.PI * 0.57;
    const end = Math.PI * 0.57;
    const color = this.def.auraColor;

    ctx.save();
    ctx.translate(Math.round(this.x), Math.round(this.y));
    ctx.scale(this.facing, 1);

    const halo = ctx.createRadialGradient(
      centerX + radius * 0.42,
      centerY,
      1,
      centerX,
      centerY,
      radius * 1.08,
    );
    halo.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
    halo.addColorStop(0.52, `${color}44`);
    halo.addColorStop(1, `${color}00`);
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, start, end);
    ctx.arc(centerX, centerY, radius * 0.78, end, start, true);
    ctx.closePath();
    ctx.fillStyle = halo;
    ctx.fill();

    const flash = this.blockFlashFrames > 0;
    ctx.globalAlpha = flash ? 1 : 0.82;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, start, end);
    ctx.strokeStyle = flash ? '#ffffff' : `${color}ee`;
    ctx.lineWidth = flash ? 3 : 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius * 0.9, start + 0.04, end - 0.04);
    ctx.strokeStyle = flash ? '#bae6fd' : 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    if (flash) {
      ctx.globalAlpha = Math.min(1, this.blockFlashFrames / 5);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        const angle = start + 0.25 + i * 0.42;
        const inner = radius * 0.94;
        const outer = radius + 8 + (i % 2) * 4;
        ctx.beginPath();
        ctx.moveTo(centerX + Math.cos(angle) * inner, centerY + Math.sin(angle) * inner);
        ctx.lineTo(centerX + Math.cos(angle) * outer, centerY + Math.sin(angle) * outer);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  _drawAura(ctx, color, power, isCharging = false, isReady = false) {
    const auraActive =
      isCharging ||
      this.state === STATE.ATTACK_SUPER ||
      this.superAuraTimer > 0 ||
      (this.superMeter >= 100 &&
        this.state !== STATE.KO &&
        this.state !== STATE.DEFEAT &&
        this.state !== STATE.VICTORY);
    if (!auraActive) return;

    const h = Math.round(this.def.attributes.height * 1.18 * power);
    const w = Math.round(this.def.attributes.width * 1.4 * power);
    const t = this.animTime;
    ctx.save();
    ctx.translate(Math.round(this.x), Math.round(this.y));

    const haloY = -h * 0.5;
    const halo = ctx.createRadialGradient(0, haloY, w * 0.08, 0, haloY, Math.max(w, h * 0.48));
    halo.addColorStop(0, `${color}66`);
    halo.addColorStop(0.48, `${color}30`);
    halo.addColorStop(1, `${color}00`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.ellipse(0, haloY, w * 0.72, h * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isReady) {
      ctx.restore();
      return;
    }

    const footGlow = ctx.createRadialGradient(0, 2, 0, 0, 2, w * 0.76);
    footGlow.addColorStop(0, `${color}36`);
    footGlow.addColorStop(0.62, `${color}16`);
    footGlow.addColorStop(1, `${color}00`);
    ctx.fillStyle = footGlow;
    ctx.beginPath();
    ctx.ellipse(0, 2, w * 0.76, Math.max(3, w * 0.13), 0, 0, Math.PI * 2);
    ctx.fill();

    const flameGradient = ctx.createLinearGradient(0, 10, 0, -h);
    flameGradient.addColorStop(0, `${color}00`);
    flameGradient.addColorStop(0.16, `${color}12`);
    flameGradient.addColorStop(0.42, `${color}66`);
    flameGradient.addColorStop(0.84, `${color}aa`);
    flameGradient.addColorStop(1, `${color}36`);

    ctx.globalAlpha = isCharging ? 0.56 : 0.42;
    for (let i = -2; i <= 2; i++) {
      const baseX = i * (w * 0.28);
      const sway = Math.sin(t * 6 + i * 1.7) * w * 0.1;
      const peak = h * (0.58 + 0.22 * (0.5 + 0.5 * Math.sin(t * 6.5 + i * 2.3)));
      const flameW = Math.max(7, w * (0.2 - Math.abs(i) * 0.025));
      ctx.beginPath();
      ctx.moveTo(baseX - flameW, 4);
      ctx.quadraticCurveTo(baseX - flameW * 1.4 + sway, -peak * 0.42, baseX + sway, -peak);
      ctx.quadraticCurveTo(baseX + flameW * 1.4 + sway, -peak * 0.42, baseX + flameW, 4);
      ctx.quadraticCurveTo(baseX + flameW * 0.6, 9, baseX, 7);
      ctx.quadraticCurveTo(baseX - flameW * 0.6, 9, baseX - flameW, 4);
      ctx.closePath();
      ctx.fillStyle = flameGradient;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(baseX, -peak * 0.12);
      ctx.quadraticCurveTo(baseX - flameW * 0.2 + sway, -peak * 0.48, baseX + sway * 0.55, -peak * 0.78);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.lineWidth = Math.max(1, flameW * 0.1);
      ctx.stroke();
    }

    if (isCharging) {
      const ringPhase = (t * 1.5) % 1;
      const ringWidth = w * (0.65 + ringPhase * 0.75);
      ctx.globalAlpha = Math.max(0.12, 0.48 - ringPhase * 0.34);
      ctx.beginPath();
      ctx.ellipse(0, -3, ringWidth, 8 + ringPhase * 4, 0, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();

    }

    ctx.globalAlpha = isCharging ? 0.82 : 0.62;
    const moteCount = isCharging ? 8 : 5;
    for (let m = 0; m < moteCount; m++) {
      const rise = (t * 0.62 + m * 0.13) % 1;
      const mx = Math.sin(m * 2.3 + t * 2.2) * w * 0.62;
      const my = -rise * h * 1.1;
      const radius = m % 3 === 0 ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.arc(mx, my, radius, 0, Math.PI * 2);
      ctx.fillStyle = m % 3 === 0 ? '#ffffff' : color;
      ctx.fill();
    }
    ctx.restore();
  }
}

export { drawFighterPortrait } from './charArt.js';
