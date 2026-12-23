/**
 * MUGEN: BATTLEWORLD — Lutador: Luffy (Universo Pirata)
 * Sprites PNG em `assets/sprites/luffy/` (`idle.png`, `portrait.png`).
 */
export const luffy = {
  id: 'luffy',
  name: 'LUFFY',
  universe: 'Universo Pirata',
  tagline: 'Chapéu de Palha',
  accentColor: '#ef4444',
  secondaryColor: '#facc15',
  auraColor: '#fb7185',
  superAuraColor: '#facc15',
  stats: { power: 84, speed: 90, special: 88 },
  attributes: { maxHp: 990, walkSpeed: 325, jumpVelocity: -780, gravity: 1880, width: 58, height: 124, scale: 1.0, heavySuperArmor: false, afterimageDash: true },
  visual: { style: 'goku', skin: '#f2c19b', skinShade: '#d99e75', hair: '#14161f', superHair: '#fef08a', giPrimary: '#ef4444', giShade: '#b91c1c', giSecondary: '#1d4ed8', belt: '#facc15', boots: '#78350f', bootStripe: '#facc15', eyeColor: '#0f172a', superEyeColor: '#facc15', build: 'athletic' },
  moves: {
    light: { name: 'Soco Esticado', kind: 'melee', startup: 4, active: 5, recovery: 8, damage: 46, chipDamage: 5, hitstun: 14, blockstun: 9, knockbackX: 165, knockbackY: 0, hitstop: 3, meterGain: 10, hitbox: { x: 26, y: -92, w: 72, h: 32 }, cancelInto: ['heavy', 'special', 'super'] },
    heavy: { name: 'Chute Bazuca', kind: 'melee', startup: 8, active: 6, recovery: 15, damage: 96, chipDamage: 12, hitstun: 22, blockstun: 14, knockbackX: 350, knockbackY: -190, hitstop: 6, meterGain: 16, hitbox: { x: 24, y: -98, w: 94, h: 48 }, cancelInto: ['special', 'super'] },
    air: { name: 'Chute Aéreo', kind: 'melee', startup: 5, active: 10, recovery: 10, damage: 66, chipDamage: 8, hitstun: 17, blockstun: 11, knockbackX: 220, knockbackY: -90, hitstop: 4, meterGain: 12, hitbox: { x: 18, y: -74, w: 76, h: 44 }, cancelInto: [] },
    special: { name: 'Gomu Gomu no Pistol', command: '↓ → + Atk  ou  L', kind: 'dash_orb', startup: 9, active: 18, recovery: 17, damage: 116, chipDamage: 18, hitstun: 26, blockstun: 15, knockbackX: 460, knockbackY: -220, hitstop: 6, meterGain: 20, dashSpeed: 680, hitbox: { x: 20, y: -96, w: 86, h: 52 }, cancelInto: ['super'] },
    super: { name: 'Jet Gatling', command: 'U  ou  J+K (100%)', kind: 'ultra_barrage', startup: 10, active: 64, recovery: 20, damage: 45, chipDamage: 8, hitstun: 22, blockstun: 11, knockbackX: 280, knockbackY: -180, hitstop: 3, meterGain: 0, hitbox: { x: -16, y: -116, w: 132, h: 98 }, cancelInto: [] },
  },
  victoryQuote: 'Eu vou ser o Rei dos Piratas!',
  spriteSheet: null,
};
