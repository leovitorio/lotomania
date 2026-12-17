/* Análise de conjuntos: grupos de k números que costumam sair juntos (ou que deveriam
   ter saído juntos e não saíram) num horizonte de concursos, e sugestões de jogos.

   "Esperado" = quantas vezes o conjunto sairia junto se os números fossem independentes,
   dada a frequência de cada um no horizonte: N × Π(freq_i / N). */

export const TAMANHOS = [2, 3, 4, 5];
const LIMITE_OPERACOES = 4_000_000; // acima disso a tela travaria: pede horizonte menor

const comb = (n, k) => {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
};

/** Percorre todas as combinações de k elementos de `arr`, chamando fn(combinação). */
function combinar(arr, k, fn) {
  const idx = Array.from({ length: k }, (_, i) => i);
  const n = arr.length;
  if (k > n) return;
  const atual = new Array(k);
  for (;;) {
    for (let i = 0; i < k; i++) atual[i] = arr[idx[i]];
    fn(atual);
    let i = k - 1;
    while (i >= 0 && idx[i] === n - k + i) i--;
    if (i < 0) return;
    idx[i]++;
    for (let j = i + 1; j < k; j++) idx[j] = idx[j - 1] + 1;
  }
}

const chave = nums => nums.reduce((a, x) => a * 100 + x, 0);
const deChave = (c, k) => {
  const out = new Array(k);
  for (let i = k - 1; i >= 0; i--) { out[i] = c % 100; c = Math.floor(c / 100); }
  return out;
};

/** Para cada número, um mapa de bits "saiu no concurso i" (contagem conjunta rápida). */
function mapaDeBits(base, cfg) {
  const palavras = Math.ceil(base.length / 32) || 1;
  const bits = Array.from({ length: cfg.tamanho }, () => new Uint32Array(palavras));
  const freq = new Array(cfg.tamanho).fill(0);
  base.forEach((d, i) => d.nums.forEach(n => { bits[n][i >> 5] |= 1 << (i & 31); freq[n]++; }));
  return { bits, freq, palavras };
}

const popcount = x => {
  x -= (x >>> 1) & 0x55555555;
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
};

/** Quantas vezes o conjunto saiu junto e o índice do último concurso em que saiu. */
function contarJuntos({ bits, palavras }, nums) {
  let vezes = 0, ultimo = -1;
  for (let w = palavras - 1; w >= 0; w--) {
    let e = 0xffffffff;
    for (const n of nums) e &= bits[n][w];
    if (!e) continue;
    vezes += popcount(e);
    if (ultimo < 0) ultimo = w * 32 + (31 - Math.clz32(e));
  }
  return { vezes, ultimo };
}

/**
 * @param modo 'juntos' | 'separados'
 * @returns { conjuntos: [{ nums, vezes, esperado, ultimo }], erro? }
 */
export function analisarConjuntos(base, cfg, k, modo, limite = 20) {
  const N = base.length;
  if (!N) return { conjuntos: [] };
  const mapa = mapaDeBits(base, cfg);
  const esperado = nums => nums.reduce((p, n) => p * (mapa.freq[n] / N), N);
  const resultado = (nums, vezes, ultimo) => ({
    nums: [...nums], vezes, esperado: esperado(nums), ultimo: ultimo >= 0 ? base[ultimo].id : null,
  });

  if (modo === 'juntos') {
    if (N * comb(cfg.sorteados, k) > LIMITE_OPERACOES) return { conjuntos: [], erro: 'pesado' };
    // Conta cada conjunto de k números de cada sorteio
    const contagem = new Map();
    for (const d of base) {
      const nums = [...d.nums].sort((a, b) => a - b);
      combinar(nums, k, c => { const ch = chave(c); contagem.set(ch, (contagem.get(ch) || 0) + 1); });
    }
    const repetidos = [];
    for (const [ch, vezes] of contagem) if (vezes >= 2) repetidos.push([ch, vezes]);
    const lista = repetidos.map(([ch, vezes]) => {
      const nums = deChave(ch, k);
      return { nums, vezes, forca: vezes / esperado(nums) };
    });
    lista.sort((a, b) => b.vezes - a.vezes || b.forca - a.forca);
    return {
      conjuntos: lista.slice(0, limite).map(c => resultado(c.nums, c.vezes, contarJuntos(mapa, c.nums).ultimo)),
    };
  }

  // 'separados': entre os números mais frequentes, os conjuntos que mais "deveriam" ter
  // saído juntos (esperado alto) e saíram pouco ou nunca.
  const maxCandidatos = { 2: 100, 3: 40, 4: 25, 5: 20 }[k] ?? 20;
  const candidatos = [...cfg.numeros]
    .sort((a, b) => mapa.freq[b] - mapa.freq[a])
    .slice(0, maxCandidatos)
    .sort((a, b) => a - b);
  const lista = [];
  combinar(candidatos, k, c => {
    const { vezes, ultimo } = contarJuntos(mapa, c);
    const e = esperado(c);
    if (vezes < e) lista.push({ nums: [...c], vezes, ultimo, falta: e - vezes });
  });
  lista.sort((a, b) => b.falta - a.falta || a.vezes - b.vezes);
  return { conjuntos: lista.slice(0, limite).map(c => resultado(c.nums, c.vezes, c.ultimo)) };
}

/* ── Sugestões de jogos ── */

/** Ordem aleatória ponderada: itens de peso maior tendem a vir primeiro. */
const ordemPonderada = (itens, peso) =>
  itens.map(x => ({ x, ch: Math.random() ** (1 / Math.max(peso(x), 1e-6)) }))
    .sort((a, b) => b.ch - a.ch)
    .map(o => o.x);

/** Como o jogo teria se saído em cada concurso do horizonte. */
export function testarJogo(nums, base, cfg) {
  const set = new Set(nums);
  let soma = 0, max = 0, premiados = 0;
  for (const d of base) {
    const a = d.nums.reduce((t, n) => t + (set.has(n) ? 1 : 0), 0);
    soma += a;
    if (a > max) max = a;
    if (cfg.premios[a]) premiados++;
  }
  return { media: base.length ? soma / base.length : 0, max, premiados };
}

const ehPar = n => n % 2 === 0;

/** Quantos sorteios do horizonte tiveram 0, 1, 2… números pares. */
export function distribuicaoPares(base, cfg) {
  const hist = new Array(cfg.sorteados + 1).fill(0);
  base.forEach(d => { hist[d.nums.filter(ehPar).length]++; });
  return hist;
}

/** Concurso do histórico em que o jogo teria feito o prêmio máximo (ou seja, "já saiu"), se houver. */
export function jaSaiu(nums, todos, cfg) {
  const set = new Set(nums);
  for (const d of todos) {
    let a = 0;
    for (const n of d.nums) if (set.has(n)) a++;
    if (cfg.premios[a]?.especial) return d.id;
  }
  return null;
}

export const PESOS_PADRAO = { freq: 1, juntos: 1, separados: 1, pares: 1 };

const normalizar = arr => {
  const min = Math.min(...arr), max = Math.max(...arr);
  return arr.map(v => (max > min ? (v - min) / (max - min) : 0));
};

/**
 * Gera jogos que nunca saíram, pontuando números e jogos com todas as análises
 * (nada é excluído: cada critério soma ou tira pontos conforme o peso escolhido).
 *
 * Potencial de cada número (0–100):
 *   + frequência no horizonte
 *   + participação nos conjuntos que mais saíram juntos
 *   − participação nos conjuntos que deveriam ter saído juntos e quase não saíram
 * Nota de cada jogo (0–100, relativa aos candidatos gerados):
 *   potencial médio dos números + conjuntos "juntos" completos no jogo
 *   − conjuntos "não juntos" completos + proximidade da preferência de pares × ímpares
 *
 * @param base   concursos do horizonte analisado
 * @param todos  histórico completo (descarta jogos que já saíram)
 * @param pares  preferência de quantidade de pares (null = sem preferência)
 */
export function gerarSugestoes(base, todos, cfg, { k = 2, tamanho, pares = null, pesos = PESOS_PADRAO, quantidade = 8 }) {
  const juntos = analisarConjuntos(base, cfg, k, 'juntos', 40);
  const listaJ = juntos.erro ? [] : juntos.conjuntos;
  const listaS = analisarConjuntos(base, cfg, k, 'separados', 40).conjuntos;
  const nums = cfg.numeros;

  /* ── Potencial por número ── */
  const freq = new Array(cfg.tamanho).fill(0);
  base.forEach(d => d.nums.forEach(n => freq[n]++));
  const maxVezes = Math.max(1, ...listaJ.map(c => c.vezes));
  const maxFalta = Math.max(1e-9, ...listaS.map(c => c.esperado - c.vezes));
  const jRaw = new Array(cfg.tamanho).fill(0);
  const sRaw = new Array(cfg.tamanho).fill(0);
  listaJ.forEach(c => c.nums.forEach(n => { jRaw[n] += c.vezes / maxVezes; }));
  listaS.forEach(c => c.nums.forEach(n => { sRaw[n] += (c.esperado - c.vezes) / maxFalta; }));
  const fN = normalizar(nums.map(n => freq[n]));
  const jN = normalizar(nums.map(n => jRaw[n]));
  const sN = normalizar(nums.map(n => sRaw[n]));
  const bruto = nums.map((_, i) => pesos.freq * fN[i] + pesos.juntos * jN[i] - pesos.separados * sN[i]);
  const potN = bruto.every(v => v === bruto[0]) ? nums.map(() => 0.5) : normalizar(bruto);
  const potencial = new Array(cfg.tamanho).fill(0);
  nums.forEach((n, i) => { potencial[n] = potN[i]; });

  /* ── Preferência de pares (suave) ── */
  const nPares = nums.filter(ehPar).length;
  const alvo = pares === null ? null : Math.max(tamanho - (nums.length - nPares), Math.min(pares, nPares, tamanho));
  const notaPares = p => (alvo === null ? 1 : Math.exp(-((p - alvo) ** 2) / 2));

  /* ── Candidatos: sorteio ponderado pelo potencial (metade puxada para a preferência de pares) ── */
  const peso = n => 0.08 + potencial[n] ** 1.5;
  function montar(i) {
    const ordem = ordemPonderada(nums, peso);
    if (alvo === null || i % 2) return ordem.slice(0, tamanho);
    const esc = [];
    let p = 0, im = 0;
    for (const n of ordem) {
      if (esc.length >= tamanho) break;
      if (ehPar(n) ? p < alvo : im < tamanho - alvo) { esc.push(n); ehPar(n) ? p++ : im++; }
    }
    return esc;
  }

  const vistos = new Map();
  for (let i = 0; i < 500; i++) {
    const jogo = montar(i).sort((a, b) => a - b);
    const id = jogo.join(',');
    if (vistos.has(id)) continue;
    const set = new Set(jogo);
    const contem = c => c.nums.every(n => set.has(n));
    vistos.set(id, {
      nums: jogo,
      potMedio: jogo.reduce((t, n) => t + potencial[n], 0) / jogo.length,
      qJuntos: listaJ.filter(contem).length,
      qSeparados: listaS.filter(contem).length,
      pares: jogo.filter(ehPar).length,
    });
  }

  /* ── Nota do jogo (relativa aos candidatos) ── */
  const cands = [...vistos.values()];
  const pm = normalizar(cands.map(c => c.potMedio));
  const qj = normalizar(cands.map(c => c.qJuntos));
  const qs = normalizar(cands.map(c => c.qSeparados));
  const somaPesos = 1 + pesos.juntos + pesos.separados + pesos.pares || 1;
  cands.forEach((c, i) => {
    c.pontos = (pm[i] + pesos.juntos * qj[i] - pesos.separados * qs[i] + pesos.pares * notaPares(c.pares)) / somaPesos;
  });
  const notas = normalizar(cands.map(c => c.pontos));
  cands.forEach((c, i) => { c.nota = Math.round(notas[i] * 100); });
  cands.sort((a, b) => b.pontos - a.pontos);

  /* ── Os melhores que nunca saíram, sem jogos quase iguais ── */
  const parecido = Math.max(1, Math.round(tamanho * 0.07));
  const out = [];
  let descartados = 0;
  for (const c of cands) {
    if (out.length >= quantidade) break;
    const set = new Set(c.nums);
    if (out.some(o => o.nums.filter(n => set.has(n)).length > tamanho - parecido)) continue;
    if (jaSaiu(c.nums, todos, cfg)) { descartados++; continue; }
    out.push({ ...c, teste: testarJogo(c.nums, base, cfg) });
  }

  const ranking = [...nums]
    .sort((a, b) => potencial[b] - potencial[a])
    .map(n => ({ n, potencial: Math.round(potencial[n] * 100), freq: freq[n] }));

  return {
    sugestoes: out, ranking, descartados, candidatos: cands.length,
    totalJuntos: listaJ.length, totalSeparados: listaS.length, pesado: !!juntos.erro,
  };
}
