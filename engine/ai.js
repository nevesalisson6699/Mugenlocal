/**
 * MUGEN: BATTLEWORLD — Inteligência Artificial (Fácil, Normal, Difícil)
 */

const PROFILES = {
  easy: {
    reactionMin: 0.55,
    reactionMax: 0.82,
    blockChance: 0.14,
    aggression: 0.32,
    specialChance: 0.09,
    superChance: 0.08,
    antiAirChance: 0.06,
    comboChance: 0.16,
    pauseChance: 0.2,
    chargeChance: 0.32,
    punishChance: 0.1,
    superWait: 6,
  },
  normal: {
    reactionMin: 0.26,
    reactionMax: 0.38,
    blockChance: 0.3,
    aggression: 0.48,
    specialChance: 0.17,
    superChance: 0.2,
    antiAirChance: 0.18,
    comboChance: 0.42,
    pauseChance: 0.12,
    chargeChance: 0.22,
    punishChance: 0.3,
    superWait: 4.2,
  },
  hard: {
    reactionMin: 0.14,
    reactionMax: 0.21,
    blockChance: 0.6,
    aggression: 0.76,
    specialChance: 0.3,
    superChance: 0.44,
    antiAirChance: 0.46,
    comboChance: 0.76,
    pauseChance: 0.04,
    chargeChance: 0.12,
    punishChance: 0.82,
    superWait: 1.6,
  },
};

function emptyAIInput() {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    charge: false,
    block: false,
    light: false,
    heavy: false,
    special: false,
    super: false,
    lightPressed: false,
    heavyPressed: false,
    specialPressed: false,
    superPressed: false,
    upPressed: false,
  };
}

export class FighterAI {
  constructor(difficulty = 'normal') {
    this.holdMove = 0;
    this.holdBlock = false;
    this.holdCharge = false;
    this.superWaitTimer = 0;
    this.pauseTimer = 0;
    this.setDifficulty(difficulty);
  }

  setDifficulty(diff) {
    this.difficulty = PROFILES[diff] ? diff : 'normal';
    this.profile = PROFILES[this.difficulty];
    this.timer = this.profile.reactionMax;
    this.holdMove = 0;
    this.holdBlock = false;
    this.holdCharge = false;
    this.superWaitTimer = 0;
    this.pauseTimer = 0;
  }

  update(dt, self, opponent, projectiles = []) {
    const out = emptyAIInput();
    if (!self || !opponent) return out;

    const p = this.profile;
    const bossBonus = this.difficulty === 'normal' && self.def && self.def.id === 'doom' ? 0.05 : 0;
    const blockChance = Math.min(0.65, p.blockChance + bossBonus);
    const aggression = Math.min(0.85, p.aggression + bossBonus);
    const dist = Math.abs(opponent.x - self.x);
    const forwardRight = opponent.x >= self.x;
    const incomingProj = projectiles.some(
      (pr) => pr.owner !== self && Math.abs(pr.x - self.x) < 280
    );

    this.timer -= dt;
    this.superWaitTimer = Math.max(0, this.superWaitTimer - dt);
    this.pauseTimer = Math.max(0, this.pauseTimer - dt);

    if (this.timer <= 0) {
      this.timer = p.reactionMin + Math.random() * (p.reactionMax - p.reactionMin);
      this.holdBlock = false;
      this.holdCharge = false;

      if (Math.random() < p.pauseChance) {
        this.holdMove = 0;
        this.pauseTimer = 0.12 + Math.random() * 0.2;
        return out;
      }

      if (((opponent.isAttacking && dist < 175) || incomingProj) && Math.random() < blockChance) {
        this.holdBlock = true;
        this.holdMove = -1;
      }

      if (!this.holdBlock) {
        if (dist > 360 && self.superMeter < 100 && Math.random() < p.chargeChance) {
          this.holdCharge = true;
          this.holdMove = 0;
        } else if (dist > 240) {
          this.holdMove = Math.random() < 0.82 ? 1 : 0;
        } else if (dist > 118) {
          this.holdMove = Math.random() < aggression ? 1 : Math.random() < 0.35 ? -1 : 0;
        } else {
          this.holdMove = Math.random() < 0.28 ? -1 : 0;
        }
      }

      if (!self.isAttacking && !this.holdBlock && !this.holdCharge && this.pauseTimer <= 0) {
        const opponentRecovering = Boolean(
          opponent.isAttacking &&
          opponent.currentMove &&
          opponent.stateFrame >= opponent.currentMove.startup + opponent.currentMove.active
        );

        if (
          this.superWaitTimer <= 0 &&
          self.superMeter >= 100 &&
          dist < 560 &&
          Math.random() < p.superChance
        ) {
          out.super = true;
          out.superPressed = true;
          this.superWaitTimer = p.superWait;
        } else if (opponentRecovering && dist < 220 && Math.random() < p.punishChance) {
          out.heavy = true;
          out.heavyPressed = true;
        } else if (!opponent.grounded && dist < 135 && Math.random() < p.antiAirChance) {
          out.up = true;
          out.heavy = true;
          out.heavyPressed = true;
        } else if (dist < 105 && Math.random() < aggression) {
          if (Math.random() < 0.56) {
            out.light = true;
            out.lightPressed = true;
          } else {
            out.heavy = true;
            out.heavyPressed = true;
          }
        } else if (dist < 155 && Math.random() < aggression * 0.68) {
          if (Math.random() < 0.68) {
            out.heavy = true;
            out.heavyPressed = true;
          } else {
            out.special = true;
            out.specialPressed = true;
          }
        } else if (dist >= 155 && dist < 540 && Math.random() < p.specialChance) {
          out.special = true;
          out.specialPressed = true;
        } else if (dist > 180 && dist < 340 && Math.random() < 0.08) {
          out.up = true;
          out.upPressed = true;
        }
      } else if (self.isAttacking && self.moveHasHit) {
        const cancels = self.currentMove && self.currentMove.cancelInto
          ? self.currentMove.cancelInto
          : [];
        if (
          this.superWaitTimer <= 0 &&
          self.superMeter >= 100 &&
          cancels.includes('super') &&
          Math.random() < p.superChance * p.comboChance
        ) {
          out.super = true;
          out.superPressed = true;
          this.superWaitTimer = p.superWait;
        } else if (
          cancels.includes('special') &&
          Math.random() < p.specialChance * p.comboChance
        ) {
          out.special = true;
          out.specialPressed = true;
        } else if (
          self.state === 'ATTACK_LIGHT' &&
          cancels.includes('heavy') &&
          Math.random() < p.comboChance
        ) {
          out.heavy = true;
          out.heavyPressed = true;
        }
      }
    }

    if (this.holdBlock) {
      out.block = true;
      return out;
    }

    if (this.holdCharge && self.superMeter < 100 && !incomingProj && dist > 180) {
      out.charge = true;
      return out;
    }

    if (this.pauseTimer > 0) return out;

    if (this.holdMove === 1) {
      out.right = forwardRight;
      out.left = !forwardRight;
    } else if (this.holdMove === -1) {
      out.left = forwardRight;
      out.right = !forwardRight;
    }

    return out;
  }
}
