/* Configuração de cada loteria. Tudo que muda entre Lotomania e Lotofácil está aqui
   (usado pelo app e pelo robô de resultados em scripts/). */

const faixa = (de, ate) => Array.from({ length: ate - de + 1 }, (_, i) => de + i);
const OURO = { cor: '#FFD700', classe: 'jackpot', bg: '#fffbe6', especial: true };

export const LOTERIAS = {
  lotomania: {
    id: 'lotomania',
    nome: 'Lotomania',
    marcador: '🟠', // usado no título das notificações
    cor: '#F7941D', corEscura: '#d97a10', corClara: '#ffa940', corSuave: 'rgba(247,148,29,0.10)',
    numeros: faixa(0, 99),
    colunas: 10,
    sorteados: 20,
    jogoMin: 1,
    jogoMax: 50,
    espelho: true,
    dias: 'segunda, quarta e sexta',
    api: 'lotomania',
    tabelaSorteios: 'lotomania_sorteios',
    tabelaJogos: 'lotomania_jogos',
    rpcVersao: 'lotomania_sorteios_versao',
    premios: {
      0: { ...OURO, msg: n => `Incrível! Você zerou no concurso ${n} e conquistou o prêmio máximo da Lotomania! 🏆` },
      15: { cor: '#e67e22', classe: 'p15', bg: '#fff4ec', msg: () => 'Parabéns! Você acertou 15 números no último concurso e garantiu um prêmio! 🎉' },
      16: { cor: '#e91e8c', classe: 'p16', bg: '#fff0f7', msg: n => `Muito bem! 16 acertos no concurso ${n} — você está no caminho certo! 💰` },
      17: { cor: '#00bcd4', classe: 'p17', bg: '#f0fdff', msg: () => 'Excelente! 17 números certeiros no último sorteio. Prêmio interessante! 🎯' },
      18: { cor: '#2980b9', classe: 'p18', bg: '#f0f7ff', msg: n => `Que sorte! Você acertou 18 números no concurso ${n}. Resultado impressionante! 🌟` },
      19: { cor: '#8e44ad', classe: 'p19', bg: '#f9f0ff', msg: () => 'Uau! 19 acertos no último concurso — você chegou pertinho do máximo! 🔥' },
      20: { ...OURO, msg: n => `PERFEITO! Você acertou todos os 20 números no concurso ${n}! Prêmio máximo absoluto! 🏆⭐` },
    },
  },

  lotofacil: {
    id: 'lotofacil',
    nome: 'Lotofácil',
    marcador: '🟣',
    cor: '#930089', corEscura: '#6f0067', corClara: '#b0279f', corSuave: 'rgba(147,0,137,0.10)',
    numeros: faixa(1, 25),
    colunas: 5,
    sorteados: 15,
    jogoMin: 15,
    jogoMax: 20,
    espelho: false,
    dias: 'segunda a sábado',
    api: 'lotofacil',
    tabelaSorteios: 'lotofacil_sorteios',
    tabelaJogos: 'lotofacil_jogos',
    rpcVersao: 'lotofacil_sorteios_versao',
    premios: {
      11: { cor: '#e67e22', classe: 'p15', bg: '#fff4ec', msg: () => 'Parabéns! 11 acertos no último concurso — prêmio garantido! 🎉' },
      12: { cor: '#e91e8c', classe: 'p16', bg: '#fff0f7', msg: n => `Muito bem! 12 acertos no concurso ${n}! 💰` },
      13: { cor: '#00bcd4', classe: 'p17', bg: '#f0fdff', msg: () => 'Excelente! 13 números certeiros no último sorteio! 🎯' },
      14: { cor: '#2980b9', classe: 'p18', bg: '#f0f7ff', msg: n => `Uau! 14 acertos no concurso ${n} — pertinho do máximo! 🔥` },
      15: { ...OURO, msg: n => `PERFEITO! Você acertou os 15 números no concurso ${n}! Prêmio máximo da Lotofácil! 🏆⭐` },
    },
  },
};

export const LISTA_LOTERIAS = Object.values(LOTERIAS);

/* Detalhes derivados (calculados uma vez) */
for (const cfg of LISTA_LOTERIAS) {
  cfg.tamanho = cfg.numeros[cfg.numeros.length - 1] + 1; // tamanho dos vetores indexados pelo número
  cfg.faixasPremio = Object.keys(cfg.premios).map(Number).sort((a, b) => a - b);
  cfg.especiais = cfg.faixasPremio.filter(n => cfg.premios[n].especial);
  cfg.premioMinimo = cfg.faixasPremio.find(n => !cfg.premios[n].especial);
  cfg.intervalo = `${String(cfg.numeros[0]).padStart(2, '0')}–${String(cfg.tamanho - 1).padStart(2, '0')}`;
  cfg.legenda = cfg.faixasPremio.map(n => ({
    cor: cfg.premios[n].cor,
    num: String(n),
    label: cfg.premios[n].especial ? 'Jackpot ⭐' : 'acertos',
    labelCor: cfg.premios[n].especial ? '#b8960c' : undefined,
  }));
}

/* ── Loteria escolhida no aparelho ── */
const K_LOTERIA = 'loterias:escolhida';

export function lerLoteriaSalva() {
  try {
    return LOTERIAS[localStorage.getItem(K_LOTERIA)] || null;
  } catch {
    return null;
  }
}

export function salvarLoteria(id) {
  try { localStorage.setItem(K_LOTERIA, id); } catch { /* modo privado */ }
}

/** Aplica as cores da loteria no app inteiro (variáveis CSS) e o título da aba. */
export function aplicarTema(cfg) {
  const s = document.documentElement.style;
  s.setProperty('--orange', cfg.cor);
  s.setProperty('--orange-dk', cfg.corEscura);
  s.setProperty('--orange-lt', cfg.corClara);
  s.setProperty('--orange-soft', cfg.corSuave);
  document.title = `Loterias · ${cfg.nome}`;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', cfg.cor);
  trocarFavicon(cfg);
}

/** Ícone da aba na cor da loteria (PNG para todos os navegadores + SVG nítido onde houver suporte). */
function trocarFavicon(cfg) {
  document.querySelectorAll('link[rel="icon"]').forEach(l => l.remove());
  const add = (type, href, sizes) => {
    const link = document.createElement('link');
    link.rel = 'icon';
    link.type = type;
    if (sizes) link.sizes = sizes;
    link.href = href;
    document.head.appendChild(link);
  };
  add('image/png', `./icons/favicon-${cfg.id}-32.png`, '32x32');
  add('image/png', `./icons/favicon-${cfg.id}-16.png`, '16x16');
  const bolas = [[8.5, 8.5, 7, 0.9], [19.5, 8.5, 7, 0.6], [8.5, 19.5, 7, 0.5], [19.5, 19.5, 7, 0.75], [14, 14, 3.5, 0.35]]
    .map(([cx, cy, r, o]) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${cfg.cor}" opacity="${o}"/>`).join('');
  add('image/svg+xml', `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28">${bolas}</svg>`)}`);
}
