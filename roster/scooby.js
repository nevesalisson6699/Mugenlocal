/**
 * MUGEN: BATTLEWORLD — Lutador: Scooby (Universo Mistério)
 * Sprites PNG em `assets/sprites/scooby/` (`idle.png`, `portrait.png`).
 */
export const scooby = {
  id: 'scooby',
  name: 'SCOOBY',
  universe: 'Universo Mistério',
  tagline: 'Cão Detetive',
  accentColor: '#38bdf8',
  secondaryColor: '#facc15',
  auraColor: '#38bdf8',
  superAuraColor: '#facc15',
  stats: { power: 72, speed: 92, special: 88 },
  attributes: { maxHp: 940, walkSpeed: 350, jumpVelocity: -775, gravity: 1880, width: 58, height: 106, scale: 1.0, heavySuperArmor: false, afterimageDash: true },
  visual: { style: 'salsicha', skin: '#9a5426', skinShade: '#6d3514', hair: '#6d3514', hairShade: '#452009', shirt: '#38bdf8', shirtShade: '#0284c7', pants: '#9a5426', pantsShade: '#6d3514', shoes: '#452009', eyeColor: '#0f172a', superEyeColor: '#facc15', build: 'athletic' },
  moves: {
    light: { name: 'Patada Veloz', kind: 'melee', startup: 3, active: 4, recovery: 7, damage: 44, chipDamage: 4, hitstun: 14, blockstun: 8, knockbackX: 150, knockbackY: 0, hitstop: 3, meterGain: 10, hitbox: { x: 22, y: -76, w: 66, h: 34 }, cancelInto: ['heavy', 'special', 'super'] },
    heavy: { name: 'Salto do Susto', kind: 'melee', startup: 7, active: 6, recovery: 14, damage: 88, chipDamage: 10, hitstun: 21, blockstun: 13, knockbackX: 320, knockbackY: -200, hitstop: 5, meterGain: 16, hitbox: { x: 18, y: -82, w: 82, h: 48 }, cancelInto: ['special', 'super'] },
    air: { name: 'Mordida Aérea', kind: 'melee', startup: 4, active: 9, recovery: 9, damage: 64, chipDamage: 7, hitstun: 16, blockstun: 10, knockbackX: 210, knockbackY: -90, hitstop: 4, meterGain: 12, hitbox: { x: 16, y: -62, w: 68, h: 40 }, cancelInto: [] },
    special: { name: 'Investida Assustada', command: '↓ → + Atk  ou  L', kind: 'blink_kick', startup: 9, active: 16, recovery: 16, damage: 112, chipDamage: 16, hitstun: 25, blockstun: 15, knockbackX: 460, knockbackY: -220, hitstop: 6, meterGain: 20, dashSpeed: 740, hitbox: { x: 18, y: -78, w: 80, h: 48 }, cancelInto: ['super'] },
    super: { name: 'Biscoito Turbo', command: 'U  ou  J+K (100%)', kind: 'shadow_clones', startup: 10, active: 64, recovery: 20, damage: 44, chipDamage: 7, hitstun: 22, blockstun: 11, knockbackX: 220, knockbackY: -180, hitstop: 4, meterGain: 0, hitbox: { x: 10, y: -96, w: 92, h: 80 }, cancelInto: [] },
  },
  victoryQuote: 'Scooby-Dooby-Doooo! Cadê meu Biscoito Scooby?',
  spriteSheet: null,
};
