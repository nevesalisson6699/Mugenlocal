const WINNER_LINES = {
  goku: 'Goku, sua comemoração vai durar menos que a próxima luta de treino.',
  naruto: 'Naruto, nem todo problema se resolve com um discurso... mas esse troféu ajuda.',
  luffy: 'Luffy, o prêmio não é carne. Eu conferi duas vezes.',
  hulk: 'Hulk ganhou. O troféu continua inteiro. Por enquanto.',
  superman: 'Superman, vitória confirmada sem precisar de visão de raio-X.',
  kratos: 'Kratos venceu e, pela primeira vez, poupou o troféu.',
  sonic: 'Sonic chegou primeiro. Eu ainda estou lendo o placar.',
  mario: 'Mario, vitória impecável. Cadê a bandeirinha no fim da fase?',
  vegeta: 'Vegeta, pode sorrir. Não, sério, ninguém vai contar para o Goku.',
  kakashi: 'Kakashi venceu antes de terminar de ler o livro.',
  sasuke: 'Sasuke, missão cumprida. O prêmio não inclui uma busca pelo seu irmão.',
  frieza: 'Freeza ganhou. Alguém esconda os controles do planeta.',
  saitama: 'Saitama, parabéns. A luta acabou antes da promoção do mercado?',
  spiderman: 'Spider-Man, vitória amigável da vizinhança. A conta do conserto vai para quem?',
  batman: 'Batman venceu. O troféu já está catalogado na Batcaverna?',
  striker: 'Striker levou o troféu. Treino, disciplina e um ótimo botão de confirmar.',
  brawler: 'Brawler venceu na raça. O narrador ainda está recuperando o fôlego.',
  punk: 'Punk ganhou. A atitude veio no pacote ou foi bônus de temporada?',
  doom: 'Doom venceu. Ajoelhar é opcional; entregar o troféu, não.',
};

const LOSER_LINES = {
  goku: 'Goku perdeu? Beleza, agora você tem um novo parceiro de treino.',
  naruto: 'Naruto caiu, mas já está fazendo um discurso de revanche.',
  luffy: 'Luffy perdeu e perguntou se o troféu era comestível.',
  hulk: 'Hulk perdeu. Vamos todos fingir que foi uma decisão tática.',
  superman: 'Superman caiu. A gravidade finalmente conseguiu um ponto.',
  kratos: 'Kratos perdeu. O silêncio depois disso é bem prudente.',
  sonic: 'Sonic perdeu? Deve ter sido por excesso de velocidade na curva.',
  mario: 'Mario caiu. Uma vida extra não estava incluída no regulamento.',
  vegeta: 'Vegeta perdeu. Ninguém viu lágrimas; eram reflexos da armadura.',
  kakashi: 'Kakashi perdeu enquanto procurava a página certa.',
  sasuke: 'Sasuke caiu. A revanche já está sendo planejada em segredo.',
  frieza: 'Freeza perdeu. O planeta agradece por continuar inteiro.',
  saitama: 'Saitama perdeu. Deve ter sido um dia de promoção muito movimentado.',
  spiderman: 'Spider-Man caiu. A teia não cobria cláusula de derrota.',
  batman: 'Batman perdeu. A contingência contra isso ficou na Batcaverna.',
  striker: 'Striker perdeu, mas já pediu outra luta para analisar o replay.',
  brawler: 'Brawler caiu. Pelo menos ninguém pode dizer que faltou impacto.',
  punk: 'Punk perdeu. Ele diz que era parte do plano. Claro que era.',
  doom: 'Doom perdeu. O trono continua, mas o controle agora é meu.',
};

const RIVALRY_LINES = {
  'goku|vegeta': 'Goku e Vegeta de novo? Vou cobrar aluguel por esse rivalidade.',
  'frieza|goku': 'Goku e Freeza: uma rivalidade tão antiga que já paga imposto.',
  'frieza|vegeta': 'Vegeta contra Freeza. Alguém avisa que o planeta não tem seguro.',
  'naruto|sasuke': 'Naruto e Sasuke: a conversa de vocês poderia ter sido um e-mail.',
  'kakashi|naruto': 'Kakashi venceu Naruto. O teste dos guizos ganhou uma edição extra.',
  'kakashi|sasuke': 'Kakashi contra Sasuke: hoje o livro ficou fechado até o fim.',
  'batman|superman': 'Batman contra Superman. Dessa vez ninguém precisou perguntar “por quê?”.',
  'kratos|superman': 'Kratos contra Superman: mitologia e capa vermelha, sem árbitro divino.',
  'hulk|kratos': 'Hulk e Kratos: o departamento de reparos pediu férias.',
  'hulk|superman': 'Hulk contra Superman. A escala de danos foi atualizada para “sim”.',
  'spiderman|batman': 'Spider-Man contra Batman: a cidade vai precisar de mais um telhado.',
  'mario|sonic': 'Mario contra Sonic: rivalidade em alta definição e velocidade questionável.',
  'goku|saitama': 'Goku e Saitama: finalmente uma luta com aquecimento de dois segundos.',
  'saitama|superman': 'Saitama contra Superman. O debate dos poderes vai durar mais que a luta.',
  'hulk|saitama': 'Hulk contra Saitama: alguém trouxe uma régua para medir o impacto?',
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

export const DEADPOOL_JOKE_COUNT =
  Object.keys(WINNER_LINES).length +
  Object.keys(LOSER_LINES).length +
  Object.keys(RIVALRY_LINES).length +
  DRAW_LINES.length +
  FOURTH_WALL_LINES.length +
  2;

function getId(fighter) {
  return fighter && (fighter.id || fighter.def?.id);
}

function getName(fighter) {
  return fighter && (fighter.name || fighter.def?.name) || 'lutador';
}

function rivalryLine(a, b) {
  const ids = [getId(a), getId(b)].filter(Boolean).sort();
  if (ids.includes('doom') && ids.length === 2) {
    const rival = getId(a) === 'doom' ? b : a;
    return `Doom contra ${getName(rival)}: mais uma tentativa de transformar tudo em propriedade dele.`;
  }
  return RIVALRY_LINES[ids.join('|')] || null;
}

export class DeadpoolEasterEgg {
  constructor(audio = null) {
    this.audio = audio;
    this.lastQuote = '';
    this.hostUrl = '';
    this.portraitUrl = '';
    this.image = null;
    this.bubble = null;
    this.panel = null;
    this.typeTimer = null;
    this._createPanel();
  }

  _createPanel() {
    const modal = document.getElementById('victory-modal');
    if (!modal) return;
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
    const trophy = document.createElement('span');
    trophy.className = 'deadpool-egg-trophy';
    trophy.setAttribute('aria-label', 'Medalha dourada');
    trophy.textContent = '★';
    figure.append(this.image, trophy);
    const speech = document.createElement('div');
    speech.className = 'deadpool-egg-speech';
    this.bubble = document.createElement('p');
    this.bubble.className = 'deadpool-egg-quote';
    speech.append(this.bubble);
    this.panel.append(figure, speech);
    modal.appendChild(this.panel);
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

  show({ winner = null, loser = null, draw = false, fighterA = null, fighterB = null } = {}) {
    if (!this.panel || !this.bubble) return;
    const a = draw ? fighterA : winner;
    const b = draw ? fighterB : loser;
    const options = [];
    const rivalry = rivalryLine(a, b);
    if (rivalry) options.push(rivalry);
    if (draw) {
      options.push(...DRAW_LINES);
    } else {
      const winnerId = getId(winner);
      const loserId = getId(loser);
      if (winnerId && WINNER_LINES[winnerId]) options.push(WINNER_LINES[winnerId]);
      if (loserId && LOSER_LINES[loserId]) options.push(LOSER_LINES[loserId]);
    }
    options.push(...FOURTH_WALL_LINES);
    if (a && b && (getId(a) === 'doom' || getId(b) === 'doom')) {
      options.push(`Doom chamou isso de destino; ${getName(a)} e ${getName(b)} chamam de mais uma luta.`);
    }
    const distinct = [...new Set(options)].filter((line) => line !== this.lastQuote);
    const quote = distinct[Math.floor(Math.random() * distinct.length)] || DRAW_LINES[0];
    this.lastQuote = quote;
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
