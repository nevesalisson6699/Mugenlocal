/**
 * MUGEN: BATTLEWORLD — Lutador: Raphael (Universo Tartarugas)
 * Sprites PNG em `assets/sprites/raphael/` (`idle.png`, `portrait.png`).
 */
export const raphael = {
  id: 'raphael',
  name: 'RAPHAEL',
  universe: 'Universo Tartarugas',
  tagline: 'Mestre dos Sais',
  accentColor: '#ef4444',
  secondaryColor: '#22c55e',
  auraColor: '#f87171',
  superAuraColor: '#ef4444',
  stats: { power: 86, speed: 86, special: 87 },
  attributes: { maxHp: 1040, walkSpeed: 320, jumpVelocity: -765, gravity: 1920, width: 62, height: 118, scale: 1.0, heavySuperArmor: false, afterimageDash: true },
  visual: { style: 'hulk', skin: '#3fa34d', skinShade: '#256c32', skinLight: '#6ad16d', hair: '#ef4444', pants: '#78350f', pantsShade: '#451a03', eyeColor: '#ffffff', superEyeColor: '#fef08a', build: 'athletic' },
  moves: {
    light: { name: 'Estocada Sai', kind: 'melee', startup: 4, active: 4, recovery: 8, damage: 48, chipDamage: 5, hitstun: 14, blockstun: 9, knockbackX: 160, knockbackY: 0, hitstop: 3, meterGain: 10, hitbox: { x: 24, y: -90, w: 68, h: 34 }, cancelInto: ['heavy', 'special', 'super'] },
    heavy: { name: 'Chute Tartaruga', kind: 'melee', startup: 8, active: 6, recovery: 15, damage: 98, chipDamage: 12, hitstun: 22, blockstun: 14, knockbackX: 350, knockbackY: -190, hitstop: 6, meterGain: 16, hitbox: { x: 22, y: -94, w: 86, h: 48 }, cancelInto: ['special', 'super'] },
    air: { name: 'Corte Descendente', kind: 'melee', startup: 5, active: 10, recovery: 10, damage: 68, chipDamage: 8, hitstun: 17, blockstun: 11, knockbackX: 220, knockbackY: -90, hitstop: 4, meterGain: 12, hitbox: { x: 18, y: -70, w: 72, h: 44 }, cancelInto: [] },
    special: { name: 'Investida Sai', command: '↓ → + Atk  ou  L', kind: 'blink_kick', startup: 9, active: 16, recovery: 16, damage: 118, chipDamage: 18, hitstun: 26, blockstun: 15, knockbackX: 470, knockbackY: -220, hitstop: 6, meterGain: 20, dashSpeed: 740, hitbox: { x: 20, y: -90, w: 84, h: 52 }, cancelInto: ['super'] },
    super: { name: 'Fúria Ninja', command: 'U  ou  J+K (100%)', kind: 'shadow_clones', startup: 10, active: 66, recovery: 20, damage: 46, chipDamage: 8, hitstun: 22, blockstun: 11, knockbackX: 260, knockbackY: -190, hitstop: 4, meterGain: 0, hitbox: { x: 10, y: -108, w: 96, h: 88 }, cancelInto: [] },
  },
  victoryQuote: 'Agora traz uma pizza bem quente! Cowabunga!',
  spriteSheet: null,
};
