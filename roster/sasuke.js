/**
 * MUGEN: BATTLEWORLD — Lutador: Sasuke (Universo Shinobi)
 * Sprites PNG em `assets/sprites/sasuke/` (`idle.png`, `portrait.png`).
 */
export const sasuke = {
  id: 'sasuke',
  name: 'SASUKE',
  universe: 'Universo Shinobi',
  tagline: 'Clã Uchiha',
  accentColor: '#6366f1',
  secondaryColor: '#f97316',
  auraColor: '#818cf8',
  superAuraColor: '#38bdf8',
  stats: { power: 84, speed: 94, special: 93 },
  attributes: { maxHp: 960, walkSpeed: 350, jumpVelocity: -795, gravity: 1930, width: 56, height: 128, scale: 1.0, heavySuperArmor: false, afterimageDash: true },
  visual: { style: 'naruto', skin: '#f4c5a0', skinShade: '#dba077', hair: '#111827', superHair: '#312e81', jacket: '#e2e8f0', jacketShade: '#94a3b8', jacketDark: '#312e81', pants: '#1e3a8a', headband: '#1e293b', headbandMetal: '#cbd5e1', eyeColor: '#ef4444', superEyeColor: '#a855f7', build: 'slim' },
  moves: {
    light: { name: 'Corte Kusanagi', kind: 'melee', startup: 3, active: 4, recovery: 7, damage: 46, chipDamage: 5, hitstun: 14, blockstun: 8, knockbackX: 150, knockbackY: 0, hitstop: 3, meterGain: 10, hitbox: { x: 24, y: -96, w: 68, h: 32 }, cancelInto: ['heavy', 'special', 'super'] },
    heavy: { name: 'Chute Leão', kind: 'melee', startup: 7, active: 6, recovery: 14, damage: 94, chipDamage: 11, hitstun: 21, blockstun: 13, knockbackX: 330, knockbackY: -220, hitstop: 5, meterGain: 16, hitbox: { x: 20, y: -96, w: 84, h: 52 }, cancelInto: ['special', 'super'] },
    air: { name: 'Golpe Sharingan', kind: 'melee', startup: 4, active: 10, recovery: 9, damage: 66, chipDamage: 7, hitstun: 16, blockstun: 10, knockbackX: 210, knockbackY: -100, hitstop: 4, meterGain: 12, hitbox: { x: 16, y: -74, w: 72, h: 42 }, cancelInto: [] },
    special: { name: 'Katon: Bola de Fogo', command: '↓ → + Atk  ou  L', kind: 'beam_projectile', startup: 12, active: 8, recovery: 19, damage: 118, chipDamage: 20, hitstun: 24, blockstun: 15, knockbackX: 410, knockbackY: -190, hitstop: 6, meterGain: 18, hitbox: { x: 36, y: -88, w: 48, h: 38 }, projectile: { speed: 690, radius: 28, color: '#f97316', coreColor: '#fef08a', tier: 'light', life: 2.2 }, cancelInto: ['super'] },
    super: { name: 'Kirin', command: 'U  ou  J+K (100%)', kind: 'seismic_slam', startup: 20, active: 18, recovery: 24, damage: 270, chipDamage: 44, hitstun: 34, blockstun: 22, knockbackX: 480, knockbackY: -400, hitstop: 10, meterGain: 0, hitbox: { x: -40, y: -130, w: 340, h: 132 }, cancelInto: [] },
  },
  victoryQuote: 'Você ainda não tem ódio suficiente.',
  spriteSheet: null,
};
