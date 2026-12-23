/**
 * MUGEN: BATTLEWORLD — Lutador: Kuririn (Universo Dragon)
 * Sprites PNG em `assets/sprites/kuririn/` (`idle.png`, `portrait.png`).
 */
export const kuririn = {
  id: 'kuririn',
  name: 'KURIRIN',
  universe: 'Universo Dragon',
  tagline: 'Guerreiro Terráqueo',
  accentColor: '#f97316',
  secondaryColor: '#facc15',
  auraColor: '#facc15',
  superAuraColor: '#fef08a',
  stats: { power: 74, speed: 86, special: 92 },
  attributes: { maxHp: 940, walkSpeed: 320, jumpVelocity: -770, gravity: 1900, width: 54, height: 104, scale: 1.0, heavySuperArmor: false, afterimageDash: false },
  visual: { style: 'goku', skin: '#f2c19b', skinShade: '#d99e75', hair: '#f2c19b', superHair: '#fef08a', giPrimary: '#f97316', giShade: '#c2410c', giSecondary: '#1e293b', belt: '#1e293b', boots: '#1e293b', bootStripe: '#facc15', eyeColor: '#0f172a', superEyeColor: '#facc15', build: 'athletic' },
  moves: {
    light: { name: 'Soco Rápido', kind: 'melee', startup: 3, active: 4, recovery: 7, damage: 42, chipDamage: 4, hitstun: 14, blockstun: 8, knockbackX: 150, knockbackY: 0, hitstop: 3, meterGain: 10, hitbox: { x: 22, y: -76, w: 60, h: 32 }, cancelInto: ['heavy', 'special', 'super'] },
    heavy: { name: 'Chute Duplo', kind: 'melee', startup: 7, active: 6, recovery: 14, damage: 88, chipDamage: 10, hitstun: 21, blockstun: 13, knockbackX: 320, knockbackY: -180, hitstop: 5, meterGain: 16, hitbox: { x: 18, y: -80, w: 78, h: 46 }, cancelInto: ['special', 'super'] },
    air: { name: 'Voadora', kind: 'melee', startup: 4, active: 10, recovery: 9, damage: 62, chipDamage: 7, hitstun: 16, blockstun: 10, knockbackX: 205, knockbackY: -90, hitstop: 4, meterGain: 12, hitbox: { x: 16, y: -62, w: 66, h: 42 }, cancelInto: [] },
    special: { name: 'Kienzan', command: '↓ → + Atk  ou  L', kind: 'beam_projectile', startup: 12, active: 8, recovery: 19, damage: 120, chipDamage: 24, hitstun: 24, blockstun: 15, knockbackX: 390, knockbackY: -190, hitstop: 6, meterGain: 18, hitbox: { x: 34, y: -78, w: 46, h: 30 }, projectile: { speed: 740, radius: 24, color: '#facc15', coreColor: '#ffffff', tier: 'light', life: 2.2 }, cancelInto: ['super'] },
    super: { name: 'Kamehameha Solar', command: 'U  ou  J+K (100%)', kind: 'super_beam', startup: 15, active: 50, recovery: 22, damage: 41, hits: 8, chipDamage: 9, hitstun: 20, blockstun: 12, knockbackX: 250, knockbackY: -140, hitstop: 3, meterGain: 0, hitbox: { x: 50, y: -102, w: 1200, h: 86 }, beamColor: '#facc15', beamCore: '#ffffff', cancelInto: [] },
  },
  victoryQuote: 'Hehe! Nunca subestime o terráqueo mais forte!',
  spriteSheet: null,
};
