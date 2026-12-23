/**
 * MUGEN: BATTLEWORLD — Lutador: Vegeta (Universo Dragon)
 * Sprites PNG em `assets/sprites/vegeta/` (`idle.png`, `portrait.png`).
 */
export const vegeta = {
  id: 'vegeta',
  name: 'VEGETA',
  universe: 'Universo Dragon',
  tagline: 'Príncipe Saiyajin',
  accentColor: '#a855f7',
  secondaryColor: '#facc15',
  auraColor: '#c084fc',
  superAuraColor: '#facc15',
  stats: { power: 88, speed: 86, special: 95 },
  attributes: { maxHp: 990, walkSpeed: 318, jumpVelocity: -765, gravity: 1900, width: 58, height: 128, scale: 1.0, heavySuperArmor: false, afterimageDash: false },
  visual: { style: 'goku', skin: '#f2c19b', skinShade: '#d99e75', hair: '#14161f', superHair: '#fde047', giPrimary: '#1d4ed8', giShade: '#1e3a8a', giSecondary: '#f8fafc', belt: '#eab308', boots: '#f8fafc', bootStripe: '#eab308', eyeColor: '#0f172a', superEyeColor: '#22d3ee', build: 'athletic' },
  moves: {
    light: { name: 'Soco Orgulho', kind: 'melee', startup: 4, active: 4, recovery: 8, damage: 50, chipDamage: 5, hitstun: 14, blockstun: 9, knockbackX: 165, knockbackY: 0, hitstop: 3, meterGain: 10, hitbox: { x: 26, y: -96, w: 64, h: 34 }, cancelInto: ['heavy', 'special', 'super'] },
    heavy: { name: 'Chute Real', kind: 'melee', startup: 8, active: 6, recovery: 15, damage: 102, chipDamage: 13, hitstun: 22, blockstun: 14, knockbackX: 360, knockbackY: -190, hitstop: 6, meterGain: 16, hitbox: { x: 22, y: -102, w: 86, h: 48 }, cancelInto: ['special', 'super'] },
    air: { name: 'Joelhada Saiyajin', kind: 'melee', startup: 5, active: 10, recovery: 10, damage: 70, chipDamage: 8, hitstun: 17, blockstun: 11, knockbackX: 220, knockbackY: -90, hitstop: 4, meterGain: 12, hitbox: { x: 18, y: -74, w: 72, h: 44 }, cancelInto: [] },
    special: { name: 'Galick Gun', command: '↓ → + Atk  ou  L', kind: 'beam_projectile', startup: 13, active: 8, recovery: 20, damage: 122, chipDamage: 22, hitstun: 25, blockstun: 15, knockbackX: 420, knockbackY: -200, hitstop: 6, meterGain: 18, hitbox: { x: 38, y: -88, w: 48, h: 38 }, projectile: { speed: 710, radius: 26, color: '#a855f7', coreColor: '#f3e8ff', tier: 'light', life: 2.2 }, cancelInto: ['super'] },
    super: { name: 'Final Flash', command: 'U  ou  J+K (100%)', kind: 'super_beam', startup: 16, active: 52, recovery: 24, damage: 45, hits: 8, chipDamage: 10, hitstun: 20, blockstun: 12, knockbackX: 270, knockbackY: -150, hitstop: 3, meterGain: 0, hitbox: { x: 50, y: -118, w: 1200, h: 92 }, beamColor: '#facc15', beamCore: '#ffffff', cancelInto: [] },
  },
  victoryQuote: 'Hmph! Um verme nunca derrotaria o Príncipe dos Saiyajins!',
  spriteSheet: null,
};
