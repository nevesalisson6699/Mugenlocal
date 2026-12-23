/**
 * MUGEN: BATTLEWORLD — Lutador: Kakashi (Universo Shinobi)
 * Sprites PNG em `assets/sprites/kakashi/` (`idle.png`, `portrait.png`).
 */
export const kakashi = {
  id: 'kakashi',
  name: 'KAKASHI',
  universe: 'Universo Shinobi',
  tagline: 'Ninja Copiador',
  accentColor: '#38bdf8',
  secondaryColor: '#64748b',
  auraColor: '#38bdf8',
  superAuraColor: '#c084fc',
  stats: { power: 82, speed: 92, special: 94 },
  attributes: { maxHp: 980, walkSpeed: 340, jumpVelocity: -785, gravity: 1920, width: 58, height: 130, scale: 1.0, heavySuperArmor: false, afterimageDash: true },
  visual: { style: 'naruto', skin: '#f4c5a0', skinShade: '#dba077', hair: '#cbd5e1', superHair: '#f8fafc', jacket: '#4d7c0f', jacketShade: '#365314', jacketDark: '#1e293b', pants: '#1e293b', headband: '#1e293b', headbandMetal: '#cbd5e1', eyeColor: '#ef4444', superEyeColor: '#c084fc', build: 'athletic' },
  moves: {
    light: { name: 'Corte Kunai', kind: 'melee', startup: 3, active: 4, recovery: 7, damage: 46, chipDamage: 5, hitstun: 14, blockstun: 8, knockbackX: 150, knockbackY: 0, hitstop: 3, meterGain: 10, hitbox: { x: 24, y: -96, w: 66, h: 32 }, cancelInto: ['heavy', 'special', 'super'] },
    heavy: { name: 'Chute Relâmpago', kind: 'melee', startup: 7, active: 6, recovery: 14, damage: 92, chipDamage: 11, hitstun: 21, blockstun: 13, knockbackX: 320, knockbackY: -210, hitstop: 5, meterGain: 16, hitbox: { x: 22, y: -98, w: 84, h: 50 }, cancelInto: ['special', 'super'] },
    air: { name: 'Ataque Aéreo', kind: 'melee', startup: 4, active: 10, recovery: 9, damage: 66, chipDamage: 7, hitstun: 16, blockstun: 10, knockbackX: 210, knockbackY: -95, hitstop: 4, meterGain: 12, hitbox: { x: 16, y: -74, w: 72, h: 42 }, cancelInto: [] },
    special: { name: 'Chidori', command: '↓ → + Atk  ou  L', kind: 'dash_orb', startup: 9, active: 18, recovery: 17, damage: 124, chipDamage: 20, hitstun: 28, blockstun: 15, knockbackX: 520, knockbackY: -240, hitstop: 7, meterGain: 20, dashSpeed: 720, hitbox: { x: 20, y: -98, w: 78, h: 54 }, cancelInto: ['super'] },
    super: { name: 'Kamui', command: 'U  ou  J+K (100%)', kind: 'ultra_barrage', startup: 11, active: 64, recovery: 20, damage: 46, chipDamage: 8, hitstun: 22, blockstun: 11, knockbackX: 260, knockbackY: -180, hitstop: 4, meterGain: 0, hitbox: { x: -16, y: -116, w: 130, h: 98 }, cancelInto: [] },
  },
  victoryQuote: 'Desculpe o atraso... Eu me perdi no caminho da vida.',
  spriteSheet: null,
};
