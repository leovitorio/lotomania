export const PRIMOS = new Set([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97]);
export const FIBONACCI = new Set([0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89]);
const multiplo3 = n => n !== 0 && n % 3 === 0;

/** Grupos de classificação usados na aba "Análise" e na tela "Análise Geral". */
export const GRUPOS = [
  {
    titulo: 'Primos', icone: '🔢',
    corA: '#8e44ad', labelA: 'Primos',
    corB: '#ddd', labelB: 'Não primos',
    textoA: '#fff', textoB: '#888',
    simA: n => PRIMOS.has(n),
  },
  {
    titulo: 'Fibonacci', icone: '🌀',
    corA: '#2980b9', labelA: 'Fibonacci',
    corB: '#ddd', labelB: 'Não Fibonacci',
    textoA: '#fff', textoB: '#888',
    simA: n => FIBONACCI.has(n),
  },
  {
    titulo: 'Múltiplos de 3', icone: '✖️',
    corA: '#00bcd4', labelA: 'Múltiplos de 3',
    corB: '#ddd', labelB: 'Não múltiplos de 3',
    textoA: '#fff', textoB: '#888',
    simA: multiplo3,
  },
  {
    titulo: 'Pares e Ímpares', icone: '⚖️',
    corA: '#e67e22', labelA: 'Ímpares',
    corB: '#27ae60', labelB: 'Pares',
    textoA: '#fff', textoB: '#fff',
    simA: n => n % 2 !== 0,
    filtro: n => !PRIMOS.has(n) && !FIBONACCI.has(n) && !multiplo3(n),
  },
];

/* ── Premiação (comparação de um jogo com os sorteios) ── */
export const PREMIO_COR = { 0: '#FFD700', 15: '#e67e22', 16: '#e91e8c', 17: '#00bcd4', 18: '#2980b9', 19: '#8e44ad', 20: '#FFD700' };
export const PREMIO_CLASS = { 0: 'jackpot', 15: 'p15', 16: 'p16', 17: 'p17', 18: 'p18', 19: 'p19', 20: 'jackpot' };
export const PREMIO_BG = { 0: '#fffbe6', 15: '#fff4ec', 16: '#fff0f7', 17: '#f0fdff', 18: '#f0f7ff', 19: '#f9f0ff', 20: '#fffbe6' };
export const PREMIO_MSG = {
  0: n => `Incrível! Você zerou no concurso ${n} e conquistou o prêmio máximo da Lotomania! 🏆`,
  15: () => 'Parabéns! Você acertou 15 números no último concurso e garantiu um prêmio! 🎉',
  16: n => `Muito bem! 16 acertos no concurso ${n} — você está no caminho certo! 💰`,
  17: () => 'Excelente! 17 números certeiros no último sorteio. Prêmio interessante! 🎯',
  18: n => `Que sorte! Você acertou 18 números no concurso ${n}. Resultado impressionante! 🌟`,
  19: () => 'Uau! 19 acertos no último concurso — você chegou pertinho do máximo! 🔥',
  20: n => `PERFEITO! Você acertou todos os 20 números no concurso ${n}! Prêmio máximo absoluto! 🏆⭐`,
};

export const LEGENDA_PREMIOS = [
  { cor: '#FFD700', num: '0', label: 'Jackpot ⭐', labelCor: '#b8960c' },
  { cor: '#e67e22', num: '15', label: 'acertos' },
  { cor: '#e91e8c', num: '16', label: 'acertos' },
  { cor: '#00bcd4', num: '17', label: 'acertos' },
  { cor: '#2980b9', num: '18', label: 'acertos' },
  { cor: '#8e44ad', num: '19', label: 'acertos' },
  { cor: '#FFD700', num: '20', label: 'Jackpot ⭐', labelCor: '#b8960c' },
];

/* ── Faixas da análise de consecutivos ── */
export const COR_FAIXAS = [
  { min: 60, cor: '#e74c3c', txt: '#fff', label: 'Muito frequente' },
  { min: 40, cor: '#e67e22', txt: '#fff', label: 'Frequente' },
  { min: 20, cor: '#f1c40f', txt: '#1a1a1a', label: 'Moderado' },
  { min: 0, cor: '#bdc3c7', txt: '#555', label: 'Baixo' },
];
export const corPorPct = pct => COR_FAIXAS.find(f => pct >= f.min) || COR_FAIXAS[COR_FAIXAS.length - 1];
