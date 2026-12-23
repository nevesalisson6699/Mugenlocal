/**
 * MUGEN: BATTLEWORLD — Lutador: Deadpool (Universo Mercenário)
 * Sprites PNG em `assets/sprites/deadpool/` (`idle.png`, `portrait.png`).
 */
export const deadpool = {
  id: 'deadpool',
  name: 'DEADPOOL',
  universe: 'Universo Mercenário',
  tagline: 'Mercenário Tagarela',
  accentColor: '#dc2626',
  secondaryColor: '#1e293b',
  auraColor: '#f87171',
  superAuraColor: '#ef4444',
  stats: { power: 83, speed: 90, special: 90 },
  attributes: { maxHp: 1020, walkSpeed: 335, jumpVelocity: -780, gravity: 1900, width: 58, height: 126, scale: 1.0, heavySuperArmor: false, afterimageDash: true },
  visual: { style: 'naruto', skin: '#dc2626', skinShade: '#991b1b', hair: '#dc2626', superHair: '#ef4444', jacket: '#dc2626', jacketShade: '#991b1b', jacketDark: '#18181b', pants: '#18181b', headband: '#18181b', headbandMetal: '#f8fafc', eyeColor: '#ffffff', superEyeColor: '#fef08a', build: 'athletic' },
  moves: {
    light: { name: 'Corte Rápido', kind: 'melee', startup: 3, active: 4, recovery: 7, damage: 46, chipDamage: 5, hitstun: 14, blockstun: 9, knockbackX: 155, knockbackY: 0, hitstop: 3, meterGain: 10, hitbox: { x: 24, y: -94, w: 68, h: 32 }, cancelInto: ['heavy', 'special', 'super'] },
    heavy: { name: 'Katana Dupla', kind: 'melee', startup: 7, active: 6, recovery: 14, damage: 96, chipDamage: 12, hitstun: 22, blockstun: 14, knockbackX: 340, knockbackY: -195, hitstop: 6, meterGain: 16, hitbox: { x: 22, y: -100, w: 88, h: 48 }, cancelInto: ['special', 'super'] },
    air: { name: 'Giro Aéreo', kind: 'melee', startup: 4, active: 10, recovery: 9, damage: 66, chipDamage: 8, hitstun: 17, blockstun: 11, knockbackX: 215, knockbackY: -95, hitstop: 4, meterGain: 12, hitbox: { x: 16, y: -74, w: 72, h: 44 }, cancelInto: [] },
    special: { name: 'Rajada Dupla', command: '↓ → + Atk  ou  L', kind: 'beam_projectile', startup: 11, active: 8, recovery: 17, damage: 114, chipDamage: 18, hitstun: 23, blockstun: 14, knockbackX: 380, knockbackY: -160, hitstop: 5, meterGain: 18, hitbox: { x: 36, y: -86, w: 46, h: 32 }, projectile: { speed: 820, radius: 18, color: '#facc15', coreColor: '#ffffff', tier: 'light', life: 2.0 }, cancelInto: ['super'] },
    super: { name: 'Corte Caótico', command: 'U  ou  J+K (100%)', kind: 'ultra_barrage', startup: 10, active: 66, recovery: 20, damage: 46, chipDamage: 8, hitstun: 22, blockstun: 11, knockbackX: 280, knockbackY: -190, hitstop: 3, meterGain: 0, hitbox: { x: -16, y: -116, w: 132, h: 98 }, cancelInto: [] },
  },
  victoryQuote: 'Alguém viu a quarta parede? Acho que quebrei de novo!',
  spriteSheet: null,
};
