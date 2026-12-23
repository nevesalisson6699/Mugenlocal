/**
 * MUGEN: BATTLEWORLD — Lutador: Spider-Man (Universo Aranha)
 * Sprites PNG em `assets/sprites/spiderman/` (`idle.png`, `portrait.png`).
 */
export const spiderman = {
  id: 'spiderman',
  name: 'SPIDER-MAN',
  universe: 'Universo Aranha',
  tagline: 'Amigo da Vizinhança',
  accentColor: '#ef4444',
  secondaryColor: '#2563eb',
  auraColor: '#38bdf8',
  superAuraColor: '#ef4444',
  stats: { power: 78, speed: 95, special: 91 },
  attributes: { maxHp: 960, walkSpeed: 360, jumpVelocity: -820, gravity: 1860, width: 64, height: 112, scale: 1.0, heavySuperArmor: false, afterimageDash: true },
  visual: { style: 'naruto', skin: '#ef4444', skinShade: '#b91c1c', hair: '#ef4444', superHair: '#ef4444', jacket: '#ef4444', jacketShade: '#b91c1c', jacketDark: '#1d4ed8', pants: '#1d4ed8', headband: '#ef4444', headbandMetal: '#ffffff', eyeColor: '#ffffff', superEyeColor: '#fef08a', build: 'slim' },
  moves: {
    light: { name: 'Golpe Ágil', kind: 'melee', startup: 3, active: 4, recovery: 7, damage: 44, chipDamage: 4, hitstun: 14, blockstun: 8, knockbackX: 150, knockbackY: 0, hitstop: 3, meterGain: 10, hitbox: { x: 24, y: -82, w: 66, h: 32 }, cancelInto: ['heavy', 'special', 'super'] },
    heavy: { name: 'Chute Acrobático', kind: 'melee', startup: 7, active: 6, recovery: 14, damage: 90, chipDamage: 10, hitstun: 21, blockstun: 13, knockbackX: 330, knockbackY: -220, hitstop: 5, meterGain: 16, hitbox: { x: 20, y: -88, w: 86, h: 48 }, cancelInto: ['special', 'super'] },
    air: { name: 'Voadora Aranha', kind: 'melee', startup: 4, active: 10, recovery: 9, damage: 66, chipDamage: 7, hitstun: 16, blockstun: 10, knockbackX: 215, knockbackY: -100, hitstop: 4, meterGain: 12, hitbox: { x: 16, y: -66, w: 74, h: 42 }, cancelInto: [] },
    special: { name: 'Teia Elástica', command: '↓ → + Atk  ou  L', kind: 'beam_projectile', startup: 11, active: 8, recovery: 17, damage: 108, chipDamage: 16, hitstun: 25, blockstun: 14, knockbackX: 370, knockbackY: -180, hitstop: 5, meterGain: 18, hitbox: { x: 34, y: -76, w: 46, h: 34 }, projectile: { speed: 750, radius: 20, color: '#e2e8f0', coreColor: '#ffffff', tier: 'light', life: 2.2 }, cancelInto: ['super'] },
    super: { name: 'Combo Aéreo da Teia', command: 'U  ou  J+K (100%)', kind: 'shadow_clones', startup: 10, active: 66, recovery: 20, damage: 46, chipDamage: 7, hitstun: 22, blockstun: 11, knockbackX: 240, knockbackY: -190, hitstop: 4, meterGain: 0, hitbox: { x: 10, y: -102, w: 96, h: 86 }, cancelInto: [] },
  },
  victoryQuote: 'Com grandes poderes vêm ótimas piadas... e responsabilidades!',
  spriteSheet: null,
};
