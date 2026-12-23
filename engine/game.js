/**
 * MUGEN: BATTLEWORLD — Motor Principal (60Hz Fixed-Timestep, Câmera 2D, Rounds, HUD & Debug F2)
 */

import { BattleworldStage, FLOOR_Y, LEFT_WALL, RIGHT_WALL, WORLD_WIDTH } from '../stages/battleworld.js';
import { Fighter, STATE } from './fighter.js';
import { CombatSystem } from './combat.js';
import { FighterAI } from './ai.js';
import { spriteLoader } from './spriteLoader.js';

export const FIXED_DT = 1 / 60;
const ROUND_TIME = 99;
const ROUNDS_TO_WIN = 2;

export class BattleEngine {
  constructor(audio) {
    this.audio = audio;
    this.stage = new BattleworldStage();
    this.combat = new CombatSystem(audio, this.stage);
    this.ai = new FighterAI('normal');

    this.f1 = null;
    this.f2 = null;
    this.mode = 'ai'; // 'ai' | 'local2p'
    this.difficulty = 'normal';
    this.matchDurationSec = 0;

    this.matchState = 'IDLE'; // 'INTRO' | 'FIGHT' | 'KO_SLOW' | 'ROUND_END' | 'MATCH_END'
    this.stateTimer = 0;
    this.roundNumber = 1;
    this.matchWasDraw = false;
    this.roundTimer = ROUND_TIME;
    this.bannerText = '';
    this.bannerColor = '#facc15';

    this.cameraX = WORLD_WIDTH * 0.5;
    this.cameraZoom = 1.0;

    this.superFlashTimer = 0;
    this.superSlowTimer = 0;
    this.specialZoomTimer = 0;
    this.specialFlashTimer = 0;
    this.koFinishTimer = 0;
    this.koFlashTimer = 0;
    this.superFlashOwner = null;
    this.superFlashMove = '';

    this.paused = false;
    this.showFps = true;
    this.debugHitboxes = false;
    this.fps = 60;

    this.onMatchEnd = null;

    this.combat.onSuperActivate = (fighter, move) => {
      this.superFlashTimer = 0.44; // ~26 frames
      this.superSlowTimer = 0.28; // crisp micro-slowmo impact right after flash
      this.superFlashOwner = fighter;
      this.superFlashMove = move.name.toUpperCase();
      this.stage.triggerDoomReaction('super');
      if (this.audio && move.kind === 'super_beam') this.audio.playSfx('superBeamCharge');
    };
    this.combat.onSpecialActivate = () => {
      this.specialZoomTimer = 0.28;
      this.specialFlashTimer = 0.1;
    };
    this.stage.onLightning = () => {
      if (this.audio && !this.paused) this.audio.playSfx('thunder');
    };
  }

  startMatch(def1, def2, mode = 'ai', difficulty = 'normal') {
    this.mode = mode;
    this.difficulty = difficulty;
    this.matchDurationSec = 0;
    this.ai.setDifficulty(difficulty);
    this.f1 = new Fighter(def1, 0, WORLD_WIDTH * 0.5 - 230, 1);
    this.f2 = new Fighter(def2, 1, WORLD_WIDTH * 0.5 + 230, -1);
    this.f1.roundsWon = 0;
    this.f2.roundsWon = 0;
    this.roundNumber = 1;
    this.matchWasDraw = false;
    this.paused = false;
    this.stage.reset();
    this._startRound();
    if (this.audio) this.audio.setMusicTrack('battle');
  }

  _startRound() {
    this.f1.resetForRound(WORLD_WIDTH * 0.5 - 230, 1);
    this.f2.resetForRound(WORLD_WIDTH * 0.5 + 230, -1);
    this.combat.reset();
    this.roundTimer = ROUND_TIME;
    this.superFlashTimer = 0;
    this.superSlowTimer = 0;
    this.specialZoomTimer = 0;
    this.specialFlashTimer = 0;
    this.koFinishTimer = 0;
    this.koFlashTimer = 0;
    this.superFlashOwner = null;
    this.matchState = 'INTRO';
    this.stateTimer = 1.95;
    this.cameraX = WORLD_WIDTH * 0.5;

    if (this.roundNumber === 1) {
      this.bannerText = 'ROUND 1';
      this.bannerColor = '#facc15';
      if (this.audio) {
        this.audio.setBattleIntensity(false);
        this.audio.playSfx('roundCall');
      }
    } else if (this.roundNumber === 2) {
      this.bannerText = 'ROUND 2';
      this.bannerColor = '#facc15';
      if (this.audio) {
        this.audio.setBattleIntensity(false);
        this.audio.playSfx('roundCall');
      }
    } else {
      this.bannerText = 'FINAL ROUND';
      this.bannerColor = '#ef4444';
      if (this.audio) {
        this.audio.setBattleIntensity(true);
        this.audio.playSfx('finalRoundCall');
      }
    }
  }

  setPaused(paused) {
    this.paused = paused;
  }

  step(rawDt, p1Input, p2Input) {
    if (this.paused || !this.f1 || !this.f2) return;
    if (this.matchState !== 'IDLE' && this.matchState !== 'MATCH_END') {
      this.matchDurationSec += Math.max(0, Number(rawDt) || 0);
    }

    this.stage.update(rawDt);
    this.stage.setFightContext((this.f1.x + this.f2.x) * 0.5);
    if (this.specialZoomTimer > 0) this.specialZoomTimer = Math.max(0, this.specialZoomTimer - rawDt);
    if (this.specialFlashTimer > 0) this.specialFlashTimer = Math.max(0, this.specialFlashTimer - rawDt);
    if (this.koFinishTimer > 0) this.koFinishTimer = Math.max(0, this.koFinishTimer - rawDt);
    if (this.koFlashTimer > 0) this.koFlashTimer = Math.max(0, this.koFlashTimer - rawDt);

    // Super flash freeze screen highlighting the activating fighter
    if (this.superFlashTimer > 0) {
      this.superFlashTimer = Math.max(0, this.superFlashTimer - rawDt);
      return;
    }

    // Hitstop freeze frames (impact crunch)
    if (this.combat.hitstopFrames > 0) {
      this.combat.hitstopFrames = Math.max(0, this.combat.hitstopFrames - rawDt * 60);
      if (this.combat.shakeAmount > 0) {
        this.combat.shakeAmount = Math.max(0, this.combat.shakeAmount - rawDt * 24);
      }
      return;
    }

    let timeScale = this.matchState === 'KO_SLOW' && this.koFinishTimer > 0 ? 0.25 : 1.0;
    if (this.superSlowTimer > 0 && this.matchState === 'FIGHT') {
      this.superSlowTimer = Math.max(0, this.superSlowTimer - rawDt);
      timeScale = Math.min(timeScale, 0.45);
    }
    const dt = rawDt * timeScale;

    if (this.matchState === 'INTRO') {
      this.stateTimer -= rawDt;
      if (this.stateTimer <= 0.65 && this.bannerText !== 'LUTEM!') {
        this.bannerText = 'LUTEM!';
        this.bannerColor = '#4ade80';
        if (this.audio) this.audio.playSfx('fightCall');
      }
      if (this.stateTimer <= 0) {
        this.matchState = 'FIGHT';
        this.bannerText = '';
      }
      this.f1.update(dt, null, this.f2, this.stage, this.combat, this.audio, false);
      this.f2.update(dt, null, this.f1, this.stage, this.combat, this.audio, false);
    } else if (this.matchState === 'FIGHT') {
      const effectiveP2 =
        this.mode === 'ai'
          ? this.ai.update(dt, this.f2, this.f1, this.combat.projectiles)
          : p2Input;

      this.f1.update(dt, p1Input, this.f2, this.stage, this.combat, this.audio, true);
      this.f2.update(dt, effectiveP2, this.f1, this.stage, this.combat, this.audio, true);
      this.combat.resolvePushboxes(this.f1, this.f2);
      this._resolveGroundOverlap();
      this.combat.update(dt, this.f1, this.f2, p1Input, effectiveP2);

      // Dynamic battle music intensity (Final Round or either fighter below 25% HP)
      if (this.audio) {
        const lowHp =
          this.f1.hp / this.f1.maxHp < 0.25 || this.f2.hp / this.f2.maxHp < 0.25;
        this.audio.setBattleIntensity(this.roundNumber >= 3 || lowHp);
      }

      // Countdown timer
      this.roundTimer = Math.max(0, this.roundTimer - dt);

      // Check K.O. or Time Over
      if (this.f1.hp <= 0 || this.f2.hp <= 0 || this.roundTimer <= 0) {
        this.matchState = 'KO_SLOW';
        this.stateTimer = 1.65;
        this.bannerText = this.roundTimer <= 0 && this.f1.hp > 0 && this.f2.hp > 0 ? 'TEMPO!' : 'K.O.!';
        this.bannerColor = '#ef4444';
        const isKnockout = this.f1.hp <= 0 || this.f2.hp <= 0;
        this.koFinishTimer = isKnockout ? 0.6 : 0;
        this.koFlashTimer = isKnockout ? 0.18 : 0;
        this.combat.shakeAmount = 18;
        this.stage.triggerDoomReaction('ko');
        if (this.audio) {
          this.audio.playSfx('koCall');
        }
      }
    } else if (this.matchState === 'KO_SLOW') {
      this.stateTimer -= rawDt;
      this.f1.update(dt, null, this.f2, this.stage, this.combat, this.audio, false);
      this.f2.update(dt, null, this.f1, this.stage, this.combat, this.audio, false);
      this.combat.update(dt, this.f1, this.f2, null, null);
      if (this.stateTimer <= 0) {
        this._resolveRoundWinner();
      }
    } else if (this.matchState === 'ROUND_END') {
      this.stateTimer -= rawDt;
      this.f1.update(dt, null, this.f2, this.stage, this.combat, this.audio, false);
      this.f2.update(dt, null, this.f1, this.stage, this.combat, this.audio, false);
      if (this.stateTimer <= 0) {
        if (this.matchWasDraw) {
          this.matchState = 'MATCH_END';
          if (this.onMatchEnd) {
            this.onMatchEnd(this._createMatchEndPayload(null, null, true));
          }
        } else if (this.f1.roundsWon >= ROUNDS_TO_WIN || this.f2.roundsWon >= ROUNDS_TO_WIN) {
          this.matchState = 'MATCH_END';
          if (this.onMatchEnd) {
            const winner = this.f1.roundsWon >= ROUNDS_TO_WIN ? this.f1 : this.f2;
            const loser = winner === this.f1 ? this.f2 : this.f1;
            this.onMatchEnd(this._createMatchEndPayload(winner, loser, false));
          }
        } else {
          this.roundNumber += 1;
          this._startRound();
        }
      }
    }

    this._updateCamera(rawDt);
  }

  _resolveGroundOverlap() {
    if (!this.f1.grounded || !this.f2.grounded) return;

    const box1 = this.f1.getPushbox();
    const box2 = this.f2.getPushbox();
    const overlap = Math.min(box1.x + box1.w, box2.x + box2.w) - Math.max(box1.x, box2.x);
    if (overlap <= 0) return;

    const firstIsLeft = this.f1.x <= this.f2.x;
    const left = firstIsLeft ? this.f1 : this.f2;
    const right = firstIsLeft ? this.f2 : this.f1;
    const separation = overlap + 1;
    const leftRoom = Math.max(0, left.x - LEFT_WALL);
    const rightRoom = Math.max(0, RIGHT_WALL - right.x);

    let moveLeft = Math.min(separation * 0.5, leftRoom);
    let moveRight = Math.min(separation * 0.5, rightRoom);
    let remaining = separation - moveLeft - moveRight;
    const extraLeft = Math.min(remaining, leftRoom - moveLeft);
    moveLeft += extraLeft;
    remaining -= extraLeft;
    moveRight += Math.min(remaining, rightRoom - moveRight);

    left.x -= moveLeft;
    right.x += moveRight;
  }

  _createMatchEndPayload(winner, loser, draw) {
    const hpPercent = (fighter) => fighter
      ? Math.max(0, Math.min(100, Math.round((fighter.hp / fighter.maxHp) * 100)))
      : null;
    return {
      winner,
      loser,
      draw,
      fighterA: this.f1,
      fighterB: this.f2,
      winnerHpPct: hpPercent(winner),
      loserHpPct: hpPercent(loser),
      winnerRounds: winner ? winner.roundsWon : null,
      loserRounds: loser ? loser.roundsWon : null,
      totalDamage: Math.round(this.f1.totalDamageDealt + this.f2.totalDamageDealt),
      maxCombo: Math.max(this.f1.maxCombo, this.f2.maxCombo),
      winnerSupers: winner ? winner.supersUsed : 0,
      loserSupers: loser ? loser.supersUsed : 0,
      totalSupers: this.f1.supersUsed + this.f2.supersUsed,
      matchDurationSec: Number(this.matchDurationSec.toFixed(1)),
      mode: this.mode === 'ai' ? '1P' : '2P',
      difficulty: this.difficulty,
      p1Won: draw ? null : winner === this.f1,
    };
  }

  _resolveRoundWinner() {
    let winner = null;
    const setEndState = (fighter, state) => {
      fighter.state = state;
      fighter.stateFrame = 0;
      fighter.currentMove = null;
      fighter.currentMoveKey = null;
      fighter.currentMoveIsAntiAir = false;
      fighter.moveHasHit = false;
      fighter.stunFrames = 0;
      fighter.chargeTimer = 0;
      fighter.isManualBlock = false;
    };

    if (this.f1.hp > this.f2.hp) {
      winner = this.f1;
      this.f1.roundsWon += 1;
      setEndState(this.f1, STATE.VICTORY);
      setEndState(this.f2, STATE.KO);
    } else if (this.f2.hp > this.f1.hp) {
      winner = this.f2;
      this.f2.roundsWon += 1;
      setEndState(this.f2, STATE.VICTORY);
      setEndState(this.f1, STATE.KO);
    } else {
      // Double KO / Draw -> both get a point unless at match point
      this.f1.roundsWon = Math.min(ROUNDS_TO_WIN - 1, this.f1.roundsWon + 1);
      this.f2.roundsWon = Math.min(ROUNDS_TO_WIN - 1, this.f2.roundsWon + 1);
      this.matchWasDraw = true;
      if (this.f1.hp <= 0) setEndState(this.f1, STATE.KO);
      if (this.f2.hp <= 0) setEndState(this.f2, STATE.KO);
    }

    this.matchState = 'ROUND_END';
    this.stateTimer = 1.9;
    this.bannerText = winner ? `${winner.def.name} VENCE!` : 'EMPATE!';
    this.bannerColor = '#4ade80';
    if (winner && this.audio) {
      this.audio.setBattleIntensity(false);
      this.audio.playSfx('victoryCall');
    }
  }

  _updateCamera(dt) {
    const midX = (this.f1.x + this.f2.x) * 0.5;
    const minCam = 640;
    const maxCam = WORLD_WIDTH - 640;
    const targetX = Math.max(minCam, Math.min(maxCam, midX));
    this.cameraX += (targetX - this.cameraX) * Math.min(1, dt * 8);

    const dist = Math.abs(this.f1.x - this.f2.x);
    let targetZoom = Math.max(0.95, Math.min(1.09, 1.15 - dist / 2400));
    if (this.superFlashTimer > 0 || this.superSlowTimer > 0 || this.koFinishTimer > 0) {
      targetZoom += 0.13;
    } else if (this.specialZoomTimer > 0) {
      targetZoom += 0.07;
    }
    this.cameraZoom += (targetZoom - this.cameraZoom) * Math.min(1, dt * 8);
  }

  renderAmbientBackground(ctx, viewW, viewH, dt) {
    ctx.imageSmoothingEnabled = false;
    this.stage.update(dt);
    const gentleCam = WORLD_WIDTH * 0.5 + Math.sin(this.stage.time * 0.18) * 180;
    const worldScale = viewW / 1280;
    this.stage.renderBackground(ctx, viewW, viewH, gentleCam);
    ctx.save();
    ctx.translate(Math.round(viewW * 0.5), 0);
    ctx.scale(worldScale, worldScale);
    ctx.translate(-Math.round(gentleCam), 0);
    this.stage.renderArenaFloor(ctx);
    ctx.restore();
    // Dark tint for menu legibility
    ctx.fillStyle = 'rgba(4, 6, 12, 0.36)';
    ctx.fillRect(0, 0, viewW, viewH);
  }

  render(ctx, viewW, viewH) {
    if (!this.f1 || !this.f2) return;
    ctx.imageSmoothingEnabled = false;

    const worldScale = viewW / 1280;
    const shakeX = Math.round((Math.random() - 0.5) * this.combat.shakeAmount * 0.7);
    const shakeY = Math.round((Math.random() - 0.5) * this.combat.shakeAmount * 0.5);

    // Parallax sky & Dr. Doom Pixel Fortress (native 512×288)
    this.stage.renderBackground(ctx, viewW, viewH, this.cameraX + shakeX);

    // World space transform with rounded integer translation for crisp pixels
    ctx.save();
    ctx.translate(Math.round(viewW * 0.5 + shakeX), Math.round(viewH * 0.62 + shakeY));
    ctx.scale(worldScale * this.cameraZoom, worldScale * this.cameraZoom);
    ctx.translate(-Math.round(this.cameraX), -446);

    this.stage.renderArenaFloor(ctx);

    // Super flash / Special dramatic dark veil behind fighters
    if (this.superFlashTimer > 0) {
      ctx.fillStyle = 'rgba(2, 6, 18, 0.8)';
      ctx.fillRect(0, -200, WORLD_WIDTH, 1100);
    } else if (this.specialFlashTimer > 0) {
      ctx.fillStyle = 'rgba(2, 6, 18, 0.42)';
      ctx.fillRect(0, -200, WORLD_WIDTH, 1100);
    }

    this.combat.renderBeams(ctx);

    // Draw fighters (activating fighter on top during Super flash)
    if (this.superFlashOwner === this.f1) {
      this.f2.render(ctx);
      this.f1.render(ctx);
    } else {
      this.f1.render(ctx);
      this.f2.render(ctx);
    }

    // Foreground combat effects (projectiles, shockwaves, clones, sparks)
    this.combat.renderEntities(ctx);

    // Debug hitboxes (F2)
    if (this.debugHitboxes) {
      this._renderDebugBoxes(ctx);
    }

    ctx.restore();

    // Super Flash dramatic overlay banner
    if (this.superFlashTimer > 0 && this.superFlashOwner) {
      this._renderSuperFlashOverlay(ctx, viewW, viewH);
    }
    if (this.koFlashTimer > 0) {
      ctx.save();
      ctx.globalAlpha = 0.12 * (this.koFlashTimer / 0.18);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }

    // Screen-space 16-bit Pixel Arcade HUD (native 512×288)
    this._renderHUD(ctx, viewW, viewH);
  }

  _renderSuperFlashOverlay(ctx, w, h) {
    const f = this.superFlashOwner;
    const top = Math.round(h * 0.405);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, top + 13);
    ctx.lineTo(w, top - 4);
    ctx.lineTo(w, top + 38);
    ctx.lineTo(0, top + 55);
    ctx.closePath();
    ctx.fillStyle = 'rgba(5, 8, 16, 0.9)';
    ctx.fill();
    ctx.strokeStyle = f.def.superAuraColor;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 1;

    const portrait = spriteLoader.getPortrait(f.def.id);
    if (portrait && portrait.naturalWidth) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(portrait, 16, top + 10, 34, 34);
      ctx.strokeStyle = f.def.superAuraColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(15, top + 9, 36, 36);
    }
    ctx.textAlign = 'left';
    ctx.font = 'bold 7px monospace';
    ctx.fillStyle = f.def.superAuraColor;
    ctx.fillText('ESPECIAL', 58, top + 19);
    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(this.superFlashMove, 58, top + 35, Math.max(80, w - 76));
    ctx.restore();
  }

  _renderDebugBoxes(ctx) {
    for (const f of [this.f1, this.f2]) {
      const hurt = f.getHurtbox();
      const push = f.getPushbox();
      const hit = f.getActiveHitbox();

      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 4;
      ctx.strokeRect(hurt.x, hurt.y, hurt.w, hurt.h);

      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.strokeRect(push.x, push.y, push.w, push.h);

      if (hit) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 4;
        ctx.fillRect(hit.x, hit.y, hit.w, hit.h);
        ctx.strokeRect(hit.x, hit.y, hit.w, hit.h);
      }
    }

    for (const pr of this.combat.projectiles) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.strokeRect(pr.x - pr.radius, pr.y - pr.radius, pr.radius * 2, pr.radius * 2);
    }
  }

  _renderHUD(ctx, w, h) {
    const pad = 12;
    const barW = 198;
    const barH = 12;
    const barY = 12;

    ctx.save();
    // Central retro beveled Timer box
    ctx.fillStyle = '#050810';
    ctx.fillRect(Math.round(w * 0.5) - 20, 6, 40, 26);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(Math.round(w * 0.5) - 19, 7, 38, 24);
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(Math.round(w * 0.5) - 17, 9, 34, 20);

    ctx.textAlign = 'center';
    ctx.fillStyle = this.roundTimer <= 15 ? '#ef4444' : '#f8fafc';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(String(Math.ceil(this.roundTimer)).padStart(2, '0'), Math.round(w * 0.5), 25);

    // P1 & P2 beveled 16-bit HP bars
    this._drawHpBar(ctx, this.f1, Math.round(w * 0.5) - 23 - barW, barY, barW, barH, false);
    this._drawHpBar(ctx, this.f2, Math.round(w * 0.5) + 23, barY, barW, barH, true);

    // Bottom segmented SUPER energy bars (classic prominent arcade layout)
    this._drawSuperBar(ctx, this.f1, pad, h - 24, 176, 13, false);
    this._drawSuperBar(ctx, this.f2, w - pad - 176, h - 24, 176, 13, true);

    // Crisp pixel combo popups
    if (this.f1.comboCount >= 2) {
      this._drawComboPopup(ctx, 56, 80, this.f1.comboCount, this.f1.comboDamage, this.f1.def.accentColor);
    }
    if (this.f2.comboCount >= 2) {
      this._drawComboPopup(ctx, w - 56, 80, this.f2.comboCount, this.f2.comboDamage, this.f2.def.accentColor);
    }

    // Center Round / KO Banner (hard pixel shadow)
    if (this.bannerText) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 28px monospace';
      ctx.fillStyle = '#050810';
      ctx.fillText(this.bannerText, Math.round(w * 0.5) + 2, Math.round(h * 0.44) + 2);
      ctx.fillStyle = this.bannerColor;
      ctx.fillText(this.bannerText, Math.round(w * 0.5), Math.round(h * 0.44));
    }

    // Optional FPS & Debug tag
    if (this.showFps) {
      ctx.textAlign = 'left';
      ctx.font = 'bold 8px monospace';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(`FPS:${Math.round(this.fps)}`, 6, h - 4);
    }
    if (this.debugHitboxes) {
      ctx.textAlign = 'right';
      ctx.font = 'bold 8px monospace';
      ctx.fillStyle = '#4ade80';
      ctx.fillText('HITBOX[F2]', w - 6, h - 4);
    }
    ctx.restore();
  }

  _drawHpBar(ctx, fighter, x, y, w, h, rightAligned) {
    const hpRatio = Math.max(0, fighter.hp / fighter.maxHp);
    const trailRatio = Math.max(hpRatio, fighter.displayHp / fighter.maxHp);

    // Beveled dark frame + outer highlight
    ctx.fillStyle = '#050810';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x, y, w, h);

    // Trailing yellow damage bar
    ctx.fillStyle = '#eab308';
    const tw = Math.round(w * trailRatio);
    ctx.fillRect(rightAligned ? x : x + w - tw, y, tw, h);

    // Solid 2-tone 16-bit HP bar
    const fw = Math.round(w * hpRatio);
    const fx = rightAligned ? x : x + w - fw;
    ctx.fillStyle = hpRatio > 0.3 ? '#16a34a' : '#b91c1c';
    ctx.fillRect(fx, y, fw, h);
    ctx.fillStyle = hpRatio > 0.3 ? '#4ade80' : '#f87171';
    ctx.fillRect(fx, y, fw, Math.round(h * 0.45));

    // Subtle pixel segments
    ctx.fillStyle = 'rgba(5, 8, 16, 0.32)';
    for (let sx = 20; sx < w; sx += 20) {
      ctx.fillRect(x + sx, y, 1, h);
    }

    // Fighter name (hard pixel shadow)
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = rightAligned ? 'right' : 'left';
    const label = fighter.playerIndex === 1 && this.mode === 'ai' ? `${fighter.def.name} (CPU)` : fighter.def.name;
    const tx = rightAligned ? x + w : x;
    ctx.fillStyle = '#050810';
    ctx.fillText(label, tx + 1, y + h + 11);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(label, tx, y + h + 10);

    // Pixel diamond round-win gems
    for (let i = 0; i < ROUNDS_TO_WIN; i++) {
      const gx = rightAligned ? x + i * 11 + 2 : x + w - i * 11 - 9;
      const gy = y + h + 4;
      ctx.fillStyle = '#050810';
      ctx.fillRect(gx - 1, gy - 1, 8, 8);
      ctx.fillStyle = i < fighter.roundsWon ? '#facc15' : '#334155';
      ctx.fillRect(gx, gy, 6, 6);
      if (i < fighter.roundsWon) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(gx + 1, gy + 1, 2, 2);
      }
    }
  }

  _drawSuperBar(ctx, fighter, x, y, w, h, rightAligned) {
    const ratio = fighter.superMeter / 100;
    const full = ratio >= 1;
    const charging = fighter.state === STATE.CHARGE;
    const pulse = full ? 0.5 + 0.5 * Math.sin(performance.now() * 0.004) : 0;
    const chargePulse = charging && Math.floor(performance.now() / 80) % 2 === 0;

    // Hard outer black frame + arcade beveled rim
    ctx.fillStyle = '#050810';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = full
      ? '#fbbf24'
      : chargePulse
        ? '#e0f2fe'
        : '#94a3b8';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#0b1224';
    ctx.fillRect(x, y, w, h);

    // Fill
    const fw = Math.round(w * ratio);
    const fx = rightAligned ? x + w - fw : x;
    ctx.fillStyle = full
      ? '#fbbf24'
      : fighter.def.auraColor;
    ctx.fillRect(fx, y, fw, h);
    if (fw > 0) {
      ctx.fillStyle = full ? '#fef08a' : 'rgba(255,255,255,0.28)';
      ctx.fillRect(fx, y, fw, Math.round(h * 0.42));
    }
    if (full) {
      ctx.globalAlpha = 0.08 + pulse * 0.16;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 1;
    }

    // 10 crisp arcade energy segments
    ctx.fillStyle = 'rgba(5, 8, 16, 0.42)';
    const segStep = Math.floor(w / 10);
    for (let sx = segStep; sx < w - 2; sx += segStep) {
      ctx.fillRect(x + sx, y, 1, h);
    }

    // Label
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = rightAligned ? 'right' : 'left';
    let txt;
    if (full) {
      txt = fighter.playerIndex === 0
        ? 'SP 100% [P]'
        : (this.mode === 'ai' ? 'SP 100%' : 'SP 100% [5]');
    } else if (charging) {
      txt = `CARREGANDO ${Math.floor(fighter.superMeter)}%`;
    } else {
      txt = `SP ${Math.floor(fighter.superMeter)}%`;
    }
    const tx = rightAligned ? x + w - 7 : x + 7;
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#050810';
    ctx.lineJoin = 'round';
    ctx.strokeText(txt, tx, y + h - 4, w - 14);
    ctx.globalAlpha = full ? 0.78 + pulse * 0.22 : 1;
    ctx.fillStyle = full ? '#3b2f09' : (charging ? '#e0f2fe' : '#f8fafc');
    ctx.fillText(txt, tx, y + h - 4, w - 14);
    ctx.globalAlpha = 1;
  }

  _drawComboPopup(ctx, x, y, count, damage, color) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px monospace';
    ctx.fillStyle = '#050810';
    ctx.fillText(`${count}`, x + 1, y + 1);
    ctx.fillStyle = color;
    ctx.fillText(`${count}`, x, y);
    ctx.font = 'bold 8px monospace';
    ctx.fillStyle = '#050810';
    ctx.fillText(`${count} HITS`, x + 1, y + 11);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`${count} HITS`, x, y + 10);
    ctx.fillStyle = '#050810';
    ctx.fillText(`DANO ${damage}`, x + 1, y + 21);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(`DANO ${damage}`, x, y + 20);
    ctx.restore();
  }

  getDebugSnapshot() {
    return {
      mode: this.mode,
      matchState: this.matchState,
      round: this.roundNumber,
      timer: Number(this.roundTimer.toFixed(2)),
      fps: Number(this.fps.toFixed(1)),
      paused: this.paused,
      superSlowTimer: Number(this.superSlowTimer.toFixed(2)),
      hitstopFrames: Number(this.combat.hitstopFrames.toFixed(1)),
      shakeAmount: Number(this.combat.shakeAmount.toFixed(1)),
      doomThrone: this.stage.getDoomDebugState(),
      debugHitboxes: this.debugHitboxes,
      fighters: [this.f1, this.f2].filter(Boolean).map((f) => ({
        id: f.def.id,
        name: f.def.name,
        hp: f.hp,
        maxHp: f.maxHp,
        superMeter: Number(f.superMeter.toFixed(1)),
        chargeTimer: Number((f.chargeTimer || 0).toFixed(2)),
        x: Math.round(f.x),
        y: Math.round(f.y),
        state: f.state,
        grounded: f.grounded,
        afterimagesCount: f.afterimages.length,
        comboCount: f.comboCount,
        roundsWon: f.roundsWon,
        supersUsed: f.supersUsed,
        anim: spriteLoader.getLastAnimState(f.def.id),
      })),
    };
  }
}
