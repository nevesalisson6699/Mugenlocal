const WINNER_LINES = {
  goku: 'o aquecimento dele já começou.',
  naruto: 'o discurso de vitória já está pronto.',
  luffy: 'ele perguntou se o prêmio é carne.',
  hulk: 'o troféu sobreviveu por milagre.',
  superman: 'a capa saiu sem um arranhão.',
  kratos: 'até as lâminas deram uma pausa.',
  sonic: 'nem deu tempo de abrir o placar.',
  mario: 'a bandeira final apareceu no lugar certo.',
  vegeta: 'ele finge que isso era inevitável.',
  kakashi: 'o livro ficou fechado até o último golpe.',
  sasuke: 'a missão terminou; a revanche, não.',
  frieza: 'o planeta ainda está inteiro. Quase.',
  saitama: 'a luta acabou antes da promoção.',
  spiderman: 'a vizinhança vai mandar a conta.',
  batman: 'a contingência era vencer.',
  striker: 'treino e disciplina fizeram o serviço.',
  brawler: 'o replay já está pedindo um intervalo.',
  punk: 'a atitude veio com bônus.',
  doom: 'o trono continua no lugar.',
};

const LOSER_LINES = {
  goku: 'já transformou a derrota em outro treino.',
  naruto: 'está ensaiando o discurso de revanche.',
  luffy: 'perguntou se ainda pode ficar com o troféu.',
  hulk: 'pediu que ninguém comente o placar.',
  superman: 'descobriu que a gravidade também joga.',
  kratos: 'ficou quieto. É melhor respeitar esse silêncio.',
  sonic: 'passou rápido demais pela curva.',
  mario: 'procurou uma vida extra no menu.',
  vegeta: 'diz que o placar está de cabeça para baixo.',
  kakashi: 'estava procurando a página certa.',
  sasuke: 'já planeja a revanche em segredo.',
  frieza: 'prometeu que o planeta vai se arrepender.',
  saitama: 'talvez estivesse pensando na promoção do mercado.',
  spiderman: 'a teia não cobria a cláusula de derrota.',
  batman: 'deixou a contingência contra isso na Batcaverna.',
  striker: 'já pediu o replay para analisar cada golpe.',
  brawler: 'pelo menos ninguém diz que faltou impacto.',
  punk: 'jura que perder fazia parte do plano.',
  doom: 'vai ter de assistir à revanche sem o trono.',
};

const RIVALRY_LINES = {
  'goku|vegeta': {
    goku: 'o treino acabou, mas a revanche já está marcada.',
    vegeta: 'o príncipe levou essa; não conta para o Goku.',
  },
  'frieza|goku': {
    goku: 'a rivalidade sobreviveu a mais uma explosão planetária.',
    frieza: 'a revanche cósmica ficou por conta do Freeza.',
  },
  'frieza|vegeta': {
    vegeta: 'o príncipe virou o jogo desta vez.',
    frieza: 'Freeza ainda acha que manda no planeta.',
  },
  'naruto|sasuke': {
    naruto: 'a conversa poderia ter sido um e-mail, mas valeu o combate.',
    sasuke: 'a resposta veio em forma de revanche.',
  },
  'hulk|naruto': {
    hulk: 'o Rasengan não foi páreo para a força bruta.',
    naruto: 'o ninja venceu sem precisar de mais clones.',
  },
  'kakashi|naruto': {
    kakashi: 'o teste dos guizos ganhou uma edição extra.',
    naruto: 'o aluno finalmente passou do mestre.',
  },
  'kakashi|sasuke': {
    kakashi: 'o livro ficou fechado até o último golpe.',
    sasuke: 'o aluno virou o jogo; Kakashi vai reler as regras.',
  },
  'batman|superman': {
    batman: 'a contingência funcionou; ninguém perguntou “por quê?”.',
    superman: 'a capa venceu a estratégia. A Batcaverna vai revisar o plano.',
  },
  'kratos|superman': {
    kratos: 'a mitologia venceu a capa vermelha, sem árbitro divino.',
    superman: 'a capa vermelha sobreviveu às lâminas do caos.',
  },
  'hulk|kratos': {
    hulk: 'o departamento de reparos pediu férias.',
    kratos: 'as lâminas acharam um jeito de conter a força bruta.',
  },
  'hulk|superman': {
    hulk: 'a escala de danos foi atualizada para “sim”.',
    superman: 'a capa saiu da luta sem virar pano de chão.',
  },
  'spiderman|batman': {
    spiderman: 'a cidade vai precisar de mais um telhado.',
    batman: 'a teia não encontrou a entrada da Batcaverna.',
  },
  'mario|sonic': {
    mario: 'a bandeira final chegou antes do ouriço.',
    sonic: 'velocidade venceu a fase do encanador.',
  },
  'goku|saitama': {
    goku: 'o aquecimento durou mais que o esperado.',
    saitama: 'a luta terminou antes da promoção do mercado.',
  },
  'saitama|superman': {
    saitama: 'o debate dos poderes vai durar mais que a luta.',
    superman: 'a capa resistiu ao soco de um golpe só.',
  },
  'hulk|saitama': {
    hulk: 'a régua de impacto quebrou no primeiro teste.',
    saitama: 'até o Hulk pediu para contar esse golpe de novo.',
  },
  'goku|spiderman': {
    goku: 'o sentido-aranha não previu mais um treino do Goku.',
    spiderman: 'o sentido-aranha avisou: hoje o Goku ficou sem teia.',
  },
  'kratos|mario': {
    kratos: 'o encanador encontrou o chefe final sem power-up.',
    mario: 'a estrela de invencibilidade não apareceu contra Kratos.',
  },
};

const DRAW_LINES = [
  'Empate! Os dois caíram e eu fiquei com o troféu. Negócio fechado.',
  'Double K.O.! O placar travou, mas meu sorriso está funcionando.',
  'Ninguém venceu. Todo mundo perdeu alguns pixels e eu ganhei uma medalha.',
];

const FOURTH_WALL_LINES = [
  'Eu não sou selecionável: minha sprite sheet pediu para ficar fora do elenco.',
  'A quarta parede caiu. Direitos autorais: a parede voltou para o lugar.',
  'Esse troféu foi hospedado no GitHub e acelerado pela Cloudflare. Publi? Não, só piada.',
  'A planilha de sprites me deixou no banco. Pelo menos o balão de fala carregou.',
  'Eu ia entrar na luta, mas o deploy disse “sem novos lutadores nesta versão”.',
];

const EVENT_LINES = {
  supers: (count) => [
    `Contei ${count} especiais. O botão P pediu férias depois da luta.`,
    `${count} especiais! Até a arena precisa de uma pausa para recarregar.`,
    `Foram ${count} especiais; alguém avisa o controle que ele sobreviveu.`,
    `${count} especiais no placar. Vou cobrar ingresso por cada explosão.`,
  ],
  close: [
    'Vitória no fio da navalha: até o placar esperou o último pixel.',
    '2–1 e coração acelerado. Eu quase chamei um árbitro de pixels.',
    'Virada no último round! O replay vai precisar de câmera lenta.',
    'Dois a um: os dois lutaram, mas só um ficou com o troféu.',
  ],
  stomp: [
    '2–0 e com quase toda a vida: isso foi luta ou demonstração?',
    'Dois rounds limpos e 75% de vida sobrando. Alguém confere o replay.',
    'Vitória por 2–0 com a barra quase cheia. Isso foi um tutorial?',
    'Dois rounds, nenhum susto. O adversário quer outra tentativa?',
  ],
  combo: (count) => [
    `${count} hits no combo! Pedi um intervalo para o contador.`,
    `Combo de ${count} golpes: meu balão de fala ficou sem fôlego.`,
    `${count} golpes encaixados. Até o botão de defesa ficou impressionado.`,
  ],
  fast: [
    'Essa luta-relâmpago acabou antes de eu terminar a entrada triunfal.',
    'KO em menos de 35 segundos. Nem deu tempo de vender pipoca.',
    'Essa luta foi tão rápida que a música ainda estava no primeiro refrão.',
  ],
  long: [
    'Essa luta durou tanto que o troféu pediu para sentar.',
    'Mais de três minutos de combate. Vou cobrar hora extra do cronômetro.',
    'Três minutos de trocação: alguém traz água para os lutadores e para mim.',
  ],
};

const CPU_LINES = {
  win: {
    easy: ['a CPU Fácil vai pedir revanche no modo treino.', 'vitória no Fácil; hoje o treino rendeu.'],
    normal: ['a CPU Normal não entregou nada de graça.', 'a CPU Normal leu o ritmo, mas o P1 leu melhor.'],
    hard: ['vencer no Difícil merece replay em câmera lenta.', 'a CPU Difícil já está pedindo revanche.'],
  },
  loss: {
    easy: ['a CPU Fácil quer conversar sobre os comandos básicos.', 'até a CPU Fácil levou essa; hora do treino.'],
    normal: ['a CPU Normal leu o ritmo e cobrou cada erro.', 'a CPU Normal venceu sem precisar de truques.'],
    hard: ['a CPU Difícil está pedindo contrato de chefe final.', 'a CPU Difícil quer saber se tem mais rounds.'],
  },
};

export const DEADPOOL_JOKE_COUNT =
  Object.keys(WINNER_LINES).length +
  Object.keys(LOSER_LINES).length +
  Object.values(RIVALRY_LINES).reduce((count, lines) => count + Object.keys(lines).length, 0) +
  DRAW_LINES.length +
  FOURTH_WALL_LINES.length +
  Object.values(EVENT_LINES).reduce((count, lines) => count + (Array.isArray(lines) ? lines.length : lines(4).length), 0) +
  Object.values(CPU_LINES).reduce((count, levels) => count + Object.values(levels).reduce((sum, lines) => sum + lines.length, 0), 0);

function getId(fighter) {
  return fighter && (fighter.id || fighter.def?.id);
}

function getName(fighter) {
  return fighter && (fighter.name || fighter.def?.name) || 'lutador';
}

function pick(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function rivalryLine(winner, loser) {
  const winnerId = getId(winner);
  const loserId = getId(loser);
  if (!winnerId || !loserId) return null;
  if (winnerId === 'doom') {
    return `${getName(winner)} venceu ${getName(loser)}; o dono da arena vai cobrar aluguel até pela revanche.`;
  }
  if (loserId === 'doom') {
    return `${getName(winner)} venceu ${getName(loser)}; a arena ficou oficialmente sem proprietário.`;
  }
  const lines = RIVALRY_LINES[[winnerId, loserId].sort().join('|')];
  const context = lines && (lines[winnerId] || lines.default);
  return context ? `${getName(winner)} venceu ${getName(loser)}: ${context}` : null;
}

function getEventQuotes(stats) {
  const {
    winner,
    loser,
    draw,
    winnerHpPct,
    winnerRounds,
    loserRounds,
    totalSupers = 0,
    totalDamage = 0,
    winnerSupers = 0,
    maxCombo = 0,
    matchDurationSec = 0,
    mode,
    difficulty = 'normal',
    p1Won,
  } = stats;
  const quotes = [];
  if (totalSupers >= 4 || winnerSupers >= 3) quotes.push(...EVENT_LINES.supers(Math.max(totalSupers, winnerSupers)));
  if (!draw && ((winnerRounds === 2 && loserRounds === 1) || (winnerHpPct != null && winnerHpPct <= 20))) {
    quotes.push(...EVENT_LINES.close);
  }
  if (!draw && winnerRounds === 2 && loserRounds === 0 && winnerHpPct >= 75) {
    quotes.push(...EVENT_LINES.stomp);
  }
  if (maxCombo >= 5) quotes.push(...EVENT_LINES.combo(maxCombo));
  if (matchDurationSec > 0 && matchDurationSec < 35) quotes.push(...EVENT_LINES.fast);
  if (matchDurationSec >= 180) quotes.push(...EVENT_LINES.long);
  if (mode === '1P' && typeof p1Won === 'boolean' && !draw) {
    const level = ['easy', 'normal', 'hard'].includes(String(difficulty).toLowerCase())
      ? String(difficulty).toLowerCase()
      : 'normal';
    const cpuLines = CPU_LINES[p1Won ? 'win' : 'loss'][level];
    const levelName = { easy: 'Fácil', normal: 'Normal', hard: 'Difícil' }[level];
    quotes.push(...cpuLines.map((cpuLine) => (
      p1Won
        ? `${getName(winner)} venceu ${getName(loser)} contra a CPU no ${levelName}: ${cpuLine}`
        : `${getName(winner)} (CPU ${levelName}) venceu ${getName(loser)}: ${cpuLine}`
    )));
  }
  if (quotes.length === 0 && matchDurationSec > 0) {
    quotes.push(
      `${Math.round(matchDurationSec)} segundos de luta e ${Math.round(totalDamage)} de dano. O placar anotou tudo.`,
      `${totalSupers} especiais em ${Math.round(matchDurationSec)} segundos: estatística oficial do meu troféu.`,
    );
  }
  return [...new Set(quotes)];
}

function getMatchupQuotes(stats) {
  if (stats.draw) {
    const fighterA = stats.fighterA;
    const fighterB = stats.fighterB;
    return [
      ...DRAW_LINES,
      `${getName(fighterA)} e ${getName(fighterB)} empataram; eu fiquei com o troféu e com a última palavra.`,
      `Empate entre ${getName(fighterA)} e ${getName(fighterB)}. A revanche já está no calendário.`,
    ];
  }
  if (!stats.winner || !stats.loser) return [];

  const winnerName = getName(stats.winner);
  const loserName = getName(stats.loser);
  const winnerFlavor = WINNER_LINES[getId(stats.winner)];
  const loserFlavor = LOSER_LINES[getId(stats.loser)];
  const rivalry = rivalryLine(stats.winner, stats.loser);
  return [...new Set([
    rivalry,
    winnerFlavor && `${winnerName} venceu ${loserName}; ${winnerFlavor}`,
    loserFlavor && `${winnerName} venceu ${loserName}; ${loserFlavor}`,
    `${winnerName} levou a luta contra ${loserName}. O troféu está comigo.`,
  ].filter(Boolean))];
}

function selectQuote(stats, recentQuotes) {
  const recent = new Set(recentQuotes);
  const groups = [
    { weight: 55, quotes: getMatchupQuotes(stats) },
    { weight: 30, quotes: getEventQuotes(stats) },
    { weight: 15, quotes: FOURTH_WALL_LINES },
  ].map((group) => ({
    weight: group.weight,
    quotes: group.quotes.filter((line) => !recent.has(line)),
  })).filter((group) => group.quotes.length > 0);

  if (groups.length === 0) return 'Essa revanche merece uma fala nova. Até eu tenho limites de repetição.';
  const totalWeight = groups.reduce((sum, group) => sum + group.weight, 0);
  let choice = Math.random() * totalWeight;
  const selected = groups.find((group) => {
    choice -= group.weight;
    return choice < 0;
  }) || groups[groups.length - 1];
  return pick(selected.quotes);
}

export class DeadpoolEasterEgg {
  constructor(audio = null) {
    this.audio = audio;
    this.quoteHistory = [];
    this.hostUrl = '';
    this.portraitUrl = '';
    this.image = null;
    this.bubble = null;
    this.panel = null;
    this.typeTimer = null;
    this._createPanel();
  }

  _createPanel() {
    const mount = document.getElementById('deadpool-egg-slot');
    if (!mount) return;
    this.panel = document.createElement('aside');
    this.panel.className = 'deadpool-egg';
    this.panel.setAttribute('aria-live', 'polite');
    this.image = document.createElement('img');
    this.image.className = 'deadpool-egg-host';
    this.image.alt = 'Deadpool com uma medalha';
    this.image.width = 32;
    this.image.height = 96;
    const figure = document.createElement('div');
    figure.className = 'deadpool-egg-figure';
    const badge = document.createElement('span');
    badge.className = 'deadpool-egg-badge';
    badge.textContent = 'DEADPOOL';
    const trophy = document.createElement('span');
    trophy.className = 'deadpool-egg-trophy';
    trophy.setAttribute('aria-label', 'Medalha dourada');
    trophy.textContent = '★';
    figure.append(badge, this.image, trophy);
    const speech = document.createElement('div');
    speech.className = 'deadpool-egg-speech';
    this.bubble = document.createElement('p');
    this.bubble.className = 'deadpool-egg-quote';
    speech.append(this.bubble);
    this.panel.append(figure, speech);
    mount.appendChild(this.panel);
  }

  async load() {
    try {
      const response = await fetch('./assets/sprites/manifest.json', { cache: 'no-cache' });
      if (!response.ok) throw new Error(`Sprite manifest returned HTTP ${response.status}`);
      const manifest = await response.json();
      const entry = manifest?.easterEggs?.deadpool;
      if (!entry || (!entry.host && !entry.portrait)) return false;
      this.hostUrl = entry.host ? `./assets/sprites/deadpool/${entry.host}` : '';
      this.portraitUrl = entry.portrait ? `./assets/sprites/deadpool/${entry.portrait}` : '';
      if (this.image) {
        this.image.onerror = () => {
          if (this.portraitUrl && this.image.src !== new URL(this.portraitUrl, document.baseURI).href) {
            this.image.src = this.portraitUrl;
          }
        };
        this.image.src = this.hostUrl || this.portraitUrl;
      }
      return true;
    } catch (error) {
      console.error('Deadpool Easter Egg could not load its manifest assets.', error);
      return false;
    }
  }

  show({
    winner = null,
    loser = null,
    draw = false,
    fighterA = null,
    fighterB = null,
    winnerHpPct = null,
    loserHpPct = null,
    winnerRounds = null,
    loserRounds = null,
    totalDamage = 0,
    maxCombo = 0,
    winnerSupers = 0,
    loserSupers = 0,
    totalSupers = 0,
    matchDurationSec = 0,
    mode = '2P',
    difficulty = 'normal',
    p1Won = null,
  } = {}) {
    if (!this.panel || !this.bubble) return;
    const stats = {
      winner: draw ? fighterA : winner,
      loser: draw ? fighterB : loser,
      draw,
      winnerHpPct,
      loserHpPct,
      winnerRounds,
      loserRounds,
      totalDamage,
      maxCombo,
      winnerSupers,
      loserSupers,
      totalSupers,
      matchDurationSec,
      mode,
      difficulty,
      p1Won,
    };
    const quote = selectQuote(stats, this.quoteHistory);
    this.quoteHistory.push(quote);
    if (this.quoteHistory.length > 6) this.quoteHistory.shift();
    if (this.typeTimer) clearInterval(this.typeTimer);
    this.bubble.textContent = '';
    this.panel.classList.remove('is-visible');
    void this.panel.offsetWidth;
    this.panel.classList.add('is-visible');
    if (this.audio) this.audio.playSfx('deadpoolSlide');

    let visibleLength = 0;
    this.typeTimer = setInterval(() => {
      visibleLength = Math.min(quote.length, visibleLength + 1);
      this.bubble.textContent = quote.slice(0, visibleLength);
      if (visibleLength % 3 === 0 && quote[visibleLength - 1] !== ' ' && this.audio) {
        this.audio.playSfx('deadpoolBlip');
      }
      if (visibleLength >= quote.length) {
        clearInterval(this.typeTimer);
        this.typeTimer = null;
        if (this.audio) this.audio.playSfx('deadpoolCelebration');
      }
    }, 22);
  }

  hide() {
    if (this.typeTimer) {
      clearInterval(this.typeTimer);
      this.typeTimer = null;
    }
    if (this.panel) this.panel.classList.remove('is-visible');
  }
}
