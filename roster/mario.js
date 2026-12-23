/**
 * MUGEN: BATTLEWORLD — Lutador: Mario (Reino Cogumelo)
 * Sprites PNG em `assets/sprites/mario/` (`idle.png`, `portrait.png`).
 */
export const mario = {
  id: 'mario',
  name: 'MARIO',
  universe: 'Reino Cogumelo',
  tagline: 'Herói Encanador',
  accentColor: '#ef4444',
  secondaryColor: '#2563eb',
  auraColor: '#f97316',
  superAuraColor: '#facc15',
  stats: { power: 80, speed: 84, special: 90 },
  attributes: { maxHp: 1000, walkSpeed: 300, jumpVelocity: -810, gravity: 1920, width: 56, height: 108, scale: 1.0, heavySuperArmor: false, afterimageDash: false },
  visual: { style: 'naruto', skin: '#f4c5a0', skinShade: '#dba077', hair: '#5c3317', superHair: '#facc15', jacket: '#ef4444', jacketShade: '#b91c1c', jacketDark: '#1d4ed8', pants: '#1d4ed8', headband: '#ef4444', headbandMetal: '#ffffff', eyeColor: '#2563eb', superEyeColor: '#facc15', build: 'athletic' },
  moves: {
    light: { name: 'Soco Estrela', kind: 'melee', startup: 4, active: 4, recovery: 8, damage: 46, chipDamage: 5, hitstun: 14, blockstun: 9, knockbackX: 155, knockbackY: 0, hitstop: 3, meterGain: 10, hitbox: { x: 22, y: -78, w: 62, h: 32 }, cancelInto: ['heavy', 'special', 'super'] },
    heavy: { name: 'Uppercut Moeda', kind: 'melee', startup: 8, active: 6, recovery: 14, damage: 94, chipDamage: 11, hitstun: 22, blockstun: 14, knockbackX: 310, knockbackY: -240, hitstop: 6, meterGain: 16, hitbox: { x: 18, y: -88, w: 78, h: 52 }, cancelInto: ['special', 'super'] },
    air: { name: 'Pulo Pisão', kind: 'melee', startup: 4, active: 10, recovery: 9, damage: 68, chipDamage: 8, hitstun: 17, blockstun: 11, knockbackX: 210, knockbackY: -90, hitstop: 4, meterGain: 12, hitbox: { x: 14, y: -62, w: 68, h: 42 }, cancelInto: [] },
    special: { name: 'Bola de Fogo', command: '↓ → + Atk  ou  L', kind: 'beam_projectile', startup: 12, active: 8, recovery: 18, damage: 108, chipDamage: 18, hitstun: 22, blockstun: 14, knockbackX: 360, knockbackY: -170, hitstop: 5, meterGain: 18, hitbox: { x: 32, y: -72, w: 42, h: 36 }, projectile: { speed: 650, radius: 22, color: '#f97316', coreColor: '#fef08a', tier: 'light', life: 2.2 }, cancelInto: ['super'] },
    super: { name: 'Estrela Invencível', command: 'U  ou  J+K (100%)', kind: 'ultra_barrage', startup: 10, active: 64, recovery: 20, damage: 44, chipDamage: 8, hitstun: 22, blockstun: 11, knockbackX: 260, knockbackY: -180, hitstop: 3, meterGain: 0, hitbox: { x: -16, y: -102, w: 126, h: 90 }, cancelInto: [] },
  },
  victoryQuote: 'It’s-a me, Mario! Vamos de novo!',
  spriteSheet: null,
};
