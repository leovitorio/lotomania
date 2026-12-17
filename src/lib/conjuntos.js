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

/**
 * Monta `quantidade` jogos de `tamanho` números seguindo o caminho escolhido:
 * - juntos: começa pelos conjuntos que mais saíram juntos e completa com os números mais frequentes;
 * - separados: escolhe pelos mais frequentes, mas nunca fecha um conjunto que "não sai junto".
 */
export function sugerirJogos(base, cfg, analise, modo, tamanho, quantidade = 3) {
  const freq = new Array(cfg.tamanho).fill(0);
  base.forEach(d => d.nums.forEach(n => freq[n]++));
  const pesoNumero = n => freq[n] + 1;
  const sugestoes = [];
  const vistas = new Set();

  for (let tentativa = 0; sugestoes.length < quantidade && tentativa < quantidade * 6; tentativa++) {
    const escolhidos = new Set();

    if (modo === 'juntos') {
      for (const c of ordemPonderada(analise.conjuntos, c => c.vezes)) {
        const novos = c.nums.filter(n => !escolhidos.has(n));
        if (escolhidos.size + novos.length <= tamanho) novos.forEach(n => escolhidos.add(n));
        if (escolhidos.size >= tamanho) break;
      }
      for (const n of ordemPonderada(cfg.numeros, pesoNumero)) {
        if (escolhidos.size >= tamanho) break;
        escolhidos.add(n);
      }
    } else {
      const bloqueios = analise.conjuntos.map(c => c.nums);
      const fecha = n => bloqueios.some(b => b.includes(n) && b.every(x => x === n || escolhidos.has(x)));
      const ordem = ordemPonderada(cfg.numeros, pesoNumero);
      for (const n of ordem) {
        if (escolhidos.size >= tamanho) break;
        if (!fecha(n)) escolhidos.add(n);
      }
      for (const n of ordem) { // raro: bloqueios demais para o tamanho pedido
        if (escolhidos.size >= tamanho) break;
        escolhidos.add(n);
      }
    }

    const nums = [...escolhidos].sort((a, b) => a - b);
    const id = nums.join(',');
    if (vistas.has(id)) continue;
    vistas.add(id);
    sugestoes.push({ nums, teste: testarJogo(nums, base, cfg) });
  }
  return sugestoes;
}
