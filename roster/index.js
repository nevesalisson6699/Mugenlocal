/**
 * MUGEN: BATTLEWORLD — Registro Modular de Lutadores (v0.5.5-beta — 20 Lutadores Jogáveis!)
 *
 * 17 lutadores clássicos (`idle.png`) + 3 animações reais multi-frame (`sheet.png` + `meta.json`).
 */

import { goku } from './goku.js';
import { naruto } from './naruto.js';
import { luffy } from './luffy.js';
import { hulk } from './hulk.js';
import { salsicha } from './salsicha.js';
import { scooby } from './scooby.js';
import { sonic } from './sonic.js';
import { mario } from './mario.js';
import { vegeta } from './vegeta.js';
import { kakashi } from './kakashi.js';
import { sasuke } from './sasuke.js';
import { kuririn } from './kuririn.js';
import { saitama } from './saitama.js';
import { spiderman } from './spiderman.js';
import { deadpool } from './deadpool.js';
import { raphael } from './raphael.js';
import { striker } from './striker.js';
import { brawler } from './brawler.js';
import { punk } from './punk.js';
import { doom } from './doom.js';

export const ROSTER = [
  goku,
  naruto,
  luffy,
  hulk,
  salsicha,
  scooby,
  sonic,
  mario,
  vegeta,
  kakashi,
  sasuke,
  kuririn,
  saitama,
  spiderman,
  deadpool,
  raphael,
  striker,
  brawler,
  punk,
  doom,
];

export const ROSTER_MAP = Object.fromEntries(ROSTER.map((fighter) => [fighter.id, fighter]));

export const COMING_SOON_SLOTS = [];
