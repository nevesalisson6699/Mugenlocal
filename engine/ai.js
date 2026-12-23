/**
 * MUGEN: BATTLEWORLD — Inteligência Artificial (Fácil, Normal, Difícil)
 */

const PROFILES = {
  easy: {
    decisionRate: 0.24,
    blockChance: 0.16,
    aggression: 0.34,
    specialChance: 0.12,
    superChance: 0.22,
    antiAirChance: 0.08,
  },
  normal: {
    decisionRate: 0.13,
    blockChance: 0.42,
    aggression: 0.58,
    specialChance: 0.26,
    superChance: 0.55,
    antiAirChance: 0.26,
  },
  hard: {
    decisionRate: 0.07,
    blockChance: 0.72,
    aggression: 0.8,
    specialChance: 0.38,
    superChance: 0.86,
    antiAirChance: 0.55,
  },
};

function emptyAIInput() {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    charge: false,
    light: false,
    medium: false,
    heavy: false,
    special: false,
    super: false,
    lightPressed: false,
    mediumPressed: false,
    heavyPressed: false,
    specialPressed: false,
    superPressed: false,
  };
}

export class FighterAI {
  constructor(difficulty = 'normal') {
    this.setDifficulty(difficulty);
    this.timer = 0;
    this.holdMove = 0; // -1 back, 0 neutral, 1 forward
    this.holdBlock = false;
    this.holdCharge = false;
  }

  setDifficulty(diff) {
    this.difficulty = PROFILES[diff] ? diff : 'normal';
    this.profile = PROFILES[this.difficulty];
  }

  update(dt, self, opponent, projectiles = []) {
    const out = emptyAIInput();
    if (!self || !opponent) return out;

    const p = this.profile;
    const dist = Math.abs(opponent.x - self.x);
    const forwardRight = opponent.x >= self.x;

    // React to incoming projectile
    const incomingProj = projectiles.some(
      (pr) => pr.owner !== self && Math.abs(pr.x - self.x) < 280
    );

    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = p.decisionRate * (0.7 + Math.random() * 0.6);
      this.holdBlock = false;
      this.holdCharge = false;

      if ((opponent.isAttacking && dist < 175) || incomingProj) {
        if (Math.random() < p.blockChance) {
          this.holdBlock = true;
          this.holdMove = -1;
        }
      }

      if (!this.holdBlock) {
        if (dist > 360 && self.superMeter < 100 && Math.random() < 0.28) {
          this.holdCharge = true;
          this.holdMove = 0;
        } else if (dist > 240) {
          this.holdMove = Math.random() < 0.85 ? 1 : 0;
        } else if (dist > 118) {
          this.holdMove = Math.random() < p.aggression ? 1 : Math.random() < 0.35 ? -1 : 0;
        } else {
          this.holdMove = Math.random() < 0.25 ? -1 : 0;
        }
      }

      // Attack decisions
      if (!self.isAttacking && !this.holdBlock && !this.holdCharge) {
        if (self.superMeter >= 100 && dist < 560 && Math.random() < p.superChance) {
          out.super = true;
          out.superPressed = true;
        } else if (!opponent.grounded && dist < 135 && Math.random() < p.antiAirChance) {
          out.up = true;
          out.medium = true;
          out.mediumPressed = true;
        } else if (dist < 105 && Math.random() < p.aggression) {
          const roll = Math.random();
          if (roll < 0.44) {
            out.light = true;
            out.lightPressed = true;
          } else if (roll < 0.78) {
            out.medium = true;
            out.mediumPressed = true;
          } else {
            out.heavy = true;
            out.heavyPressed = true;
          }
        } else if (dist < 155 && Math.random() < p.aggression * 0.72) {
          const roll = Math.random();
          if (roll < 0.36) {
            out.medium = true;
            out.mediumPressed = true;
          } else if (roll < 0.68) {
            out.heavy = true;
            out.heavyPressed = true;
          } else {
            out.special = true;
            out.specialPressed = true;
          }
        } else if (dist >= 155 && dist < 540 && Math.random() < p.specialChance) {
          out.special = true;
          out.specialPressed = true;
        } else if (dist > 180 && dist < 340 && Math.random() < 0.09) {
          out.up = true;
        }
      } else if (self.isAttacking && self.moveHasHit) {
        // Combo cancels on hit: light -> medium -> heavy -> special -> super
        if (self.superMeter >= 100 && Math.random() < p.superChance) {
          out.super = true;
          out.superPressed = true;
        } else if (Math.random() < p.specialChance * 1.6) {
          out.special = true;
          out.specialPressed = true;
        } else if (self.state === 'ATTACK_LIGHT' && Math.random() < p.aggression) {
          out.medium = true;
          out.mediumPressed = true;
        } else if (Math.random() < p.aggression) {
          out.heavy = true;
          out.heavyPressed = true;
        }
      }
    }

    if (this.holdCharge && self.superMeter < 100 && !incomingProj && dist > 180) {
      out.charge = true;
      return out;
    }

    // Apply movement direction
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
