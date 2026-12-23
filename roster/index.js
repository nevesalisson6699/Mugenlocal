/**
 * MUGEN: BATTLEWORLD — Registro Modular de Lutadores (v0.6.0-beta — 19 Lutadores Jogáveis!)
 */

import { goku } from './goku.js';
import { naruto } from './naruto.js';
import { luffy } from './luffy.js';
import { hulk } from './hulk.js';
import { superman } from './superman.js';
import { kratos } from './kratos.js';
import { sonic } from './sonic.js';
import { mario } from './mario.js';
import { vegeta } from './vegeta.js';
import { kakashi } from './kakashi.js';
import { sasuke } from './sasuke.js';
import { frieza } from './frieza.js';
import { saitama } from './saitama.js';
import { spiderman } from './spiderman.js';
import { batman } from './batman.js';
import { striker } from './striker.js';
import { brawler } from './brawler.js';
import { punk } from './punk.js';
import { doom } from './doom.js';

export const ROSTER = [
  goku,
  naruto,
  luffy,
  hulk,
  superman,
  kratos,
  sonic,
  mario,
  vegeta,
  kakashi,
  sasuke,
  frieza,
  saitama,
  spiderman,
  batman,
  striker,
  brawler,
  punk,
  doom,
];

export const ROSTER_MAP = Object.fromEntries(ROSTER.map((fighter) => [fighter.id, fighter]));

export const COMING_SOON_SLOTS = [];
