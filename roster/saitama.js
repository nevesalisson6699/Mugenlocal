/**
 * MUGEN: BATTLEWORLD — Lutador: Saitama (Associação Heróis)
 * Sprites PNG em `assets/sprites/saitama/` (`idle.png`, `portrait.png`).
 */
export const saitama = {
  id: 'saitama',
  name: 'SAITAMA',
  universe: 'Associação Heróis',
  tagline: 'Herói por Hobby',
  accentColor: '#facc15',
  secondaryColor: '#ef4444',
  auraColor: '#facc15',
  superAuraColor: '#ef4444',
  stats: { power: 100, speed: 92, special: 96 },
  attributes: { maxHp: 1180, walkSpeed: 310, jumpVelocity: -760, gravity: 1940, width: 58, height: 128, scale: 1.0, heavySuperArmor: true, afterimageDash: false },
  visual: { style: 'goku', skin: '#f4c5a0', skinShade: '#dba077', hair: '#f4c5a0', superHair: '#fef08a', giPrimary: '#facc15', giShade: '#ca8a04', giSecondary: '#ef4444', belt: '#0f172a', boots: '#ef4444', bootStripe: '#b91c1c', eyeColor: '#0f172a', superEyeColor: '#ef4444', build: 'athletic' },
  moves: {
    light: { name: 'Soco Normal', kind: 'melee', startup: 4, active: 5, recovery: 8, damage: 58, chipDamage: 7, hitstun: 16, blockstun: 11, knockbackX: 220, knockbackY: 0, hitstop: 5, meterGain: 11, hitbox: { x: 26, y: -96, w: 68, h: 36 }, cancelInto: ['heavy', 'special', 'super'] },
    heavy: { name: 'Soco Casual', kind: 'melee', superArmor: true, startup: 10, active: 7, recovery: 16, damage: 128, chipDamage: 16, hitstun: 26, blockstun: 16, knockbackX: 460, knockbackY: -220, hitstop: 8, meterGain: 18, hitbox: { x: 24, y: -102, w: 94, h: 52 }, cancelInto: ['special', 'super'] },
    air: { name: 'Chute Normal', kind: 'melee', startup: 5, active: 10, recovery: 10, damage: 78, chipDamage: 9, hitstun: 18, blockstun: 12, knockbackX: 250, knockbackY: -90, hitstop: 5, meterGain: 12, hitbox: { x: 18, y: -74, w: 74, h: 46 }, cancelInto: [] },
    special: { name: 'Socos Normais Consecutivos', command: '↓ → + Atk  ou  L', kind: 'shockwave', startup: 11, active: 10, recovery: 20, damage: 122, chipDamage: 20, hitstun: 26, blockstun: 18, knockbackX: 520, knockbackY: -180, hitstop: 7, meterGain: 20, shockwaveRadius: 215, hitbox: { x: 28, y: -128, w: 220, h: 120 }, cancelInto: ['super'] },
    super: { name: 'Soco Sério', command: 'U  ou  J+K (100%)', kind: 'seismic_slam', startup: 22, active: 18, recovery: 26, damage: 295, chipDamage: 50, hitstun: 36, blockstun: 24, knockbackX: 560, knockbackY: -440, hitstop: 12, meterGain: 0, hitbox: { x: -40, y: -132, w: 360, h: 134 }, cancelInto: [] },
  },
  victoryQuote: 'Beleza... Ainda dá tempo de pegar a promoção do mercado.',
  spriteSheet: null,
};
