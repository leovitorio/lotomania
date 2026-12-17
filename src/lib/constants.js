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

/* ── Faixas da análise de consecutivos ── */
export const COR_FAIXAS = [
  { min: 60, cor: '#e74c3c', txt: '#fff', label: 'Muito frequente' },
  { min: 40, cor: '#e67e22', txt: '#fff', label: 'Frequente' },
  { min: 20, cor: '#f1c40f', txt: '#1a1a1a', label: 'Moderado' },
  { min: 0, cor: '#bdc3c7', txt: '#555', label: 'Baixo' },
];
export const corPorPct = pct => COR_FAIXAS.find(f => pct >= f.min) || COR_FAIXAS[COR_FAIXAS.length - 1];
