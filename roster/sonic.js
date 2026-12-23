/**
 * MUGEN: BATTLEWORLD — Lutador: Sonic (Universo Mobius)
 * Sprites PNG em `assets/sprites/sonic/` (`idle.png`, `portrait.png`).
 */
export const sonic = {
  id: 'sonic',
  name: 'SONIC',
  universe: 'Universo Mobius',
  tagline: 'Ouriço Azul',
  accentColor: '#3b82f6',
  secondaryColor: '#facc15',
  auraColor: '#60a5fa',
  superAuraColor: '#facc15',
  stats: { power: 78, speed: 99, special: 90 },
  attributes: { maxHp: 930, walkSpeed: 390, jumpVelocity: -820, gravity: 1920, width: 52, height: 104, scale: 1.0, heavySuperArmor: false, afterimageDash: true },
  visual: { style: 'goku', skin: '#f4c49c', skinShade: '#d9a074', hair: '#2563eb', superHair: '#facc15', giPrimary: '#2563eb', giShade: '#1d4ed8', giSecondary: '#ffffff', belt: '#ef4444', boots: '#ef4444', bootStripe: '#ffffff', eyeColor: '#16a34a', superEyeColor: '#ef4444', build: 'slim' },
  moves: {
    light: { name: 'Jab Supersônico', kind: 'melee', startup: 3, active: 4, recovery: 6, damage: 42, chipDamage: 4, hitstun: 14, blockstun: 8, knockbackX: 150, knockbackY: 0, hitstop: 3, meterGain: 10, hitbox: { x: 22, y: -76, w: 62, h: 32 }, cancelInto: ['heavy', 'special', 'super'] },
    heavy: { name: 'Chute Sônico', kind: 'melee', startup: 6, active: 6, recovery: 13, damage: 88, chipDamage: 10, hitstun: 21, blockstun: 13, knockbackX: 330, knockbackY: -200, hitstop: 5, meterGain: 16, hitbox: { x: 18, y: -82, w: 80, h: 46 }, cancelInto: ['special', 'super'] },
    air: { name: 'Homing Attack', kind: 'melee', startup: 4, active: 10, recovery: 8, damage: 64, chipDamage: 7, hitstun: 16, blockstun: 10, knockbackX: 210, knockbackY: -100, hitstop: 4, meterGain: 12, hitbox: { x: 14, y: -64, w: 68, h: 44 }, cancelInto: [] },
    special: { name: 'Spin Dash', command: '↓ → + Atk  ou  L', kind: 'dash_orb', startup: 8, active: 18, recovery: 15, damage: 112, chipDamage: 17, hitstun: 26, blockstun: 15, knockbackX: 480, knockbackY: -210, hitstop: 6, meterGain: 20, dashSpeed: 820, hitbox: { x: 16, y: -76, w: 72, h: 52 }, cancelInto: ['super'] },
    super: { name: 'Super Sonic Blitz', command: 'U  ou  J+K (100%)', kind: 'ultra_barrage', startup: 10, active: 64, recovery: 18, damage: 46, chipDamage: 8, hitstun: 22, blockstun: 11, knockbackX: 280, knockbackY: -190, hitstop: 3, meterGain: 0, hitbox: { x: -20, y: -98, w: 132, h: 86 }, cancelInto: [] },
  },
  victoryQuote: 'Rápido demais para você acompanhar!',
  spriteSheet: null,
};
