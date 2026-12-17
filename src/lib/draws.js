/* Lógica pura dos sorteios: estatísticas e atraso. `cfg` = loteria (lib/loterias.js). */

export const pad2 = n => String(n).padStart(2, '0');
export const pad4 = n => String(n).padStart(4, '0');

/** Ordena por concurso e anexa o Set de números (usado em buscas rápidas). */
export function prepareDraws(draws) {
  return [...draws]
    .sort((a, b) => a.id - b.id)
    .map(d => ({ ...d, _numSet: new Set(d.nums) }));
}

export function computeStats(draws, cfg) {
  if (!draws.length) return null;
  const freq = Array(cfg.tamanho).fill(0);
  draws.forEach(d => d.nums.forEach(n => freq[n]++));
  const ids = draws.map(d => d.id);
  const hot = cfg.numeros.reduce((m, n) => (freq[n] > freq[m] ? n : m));
  const cold = cfg.numeros.reduce((m, n) => (freq[n] < freq[m] ? n : m));
  return {
    total: draws.length,
    min: Math.min(...ids),
    max: Math.max(...ids),
    hot: `${pad2(hot)} (${freq[hot]}×)`,
    cold: `${pad2(cold)} (${freq[cold]}×)`,
  };
}

export function filterDraws(draws, query, order) {
  const q = query.trim();
  const searchNums = q.match(/\d+/g)?.map(Number) || [];
  const qDigits = q.replace(/\D/g, '');
  const out = draws.filter(d => {
    if (!q) return true;
    if (qDigits && String(d.id).includes(qDigits)) return true;
    if (searchNums.length) return searchNums.every(n => d._numSet.has(n));
    return false;
  });
  return out.sort((a, b) => (order === 'desc' ? b.id - a.id : a.id - b.id));
}

/**
 * Índice com cache de atraso para uma lista de sorteios já ordenada.
 * Recriado sempre que a lista muda (substitui o invalidateCaches antigo).
 */
export function createDrawIndex(sorted, cfg) {
  const indexMap = new Map(sorted.map((d, i) => [d.id, i]));
  const delayCache = new Map();

  const indexOf = draw => indexMap.get(draw.id) ?? sorted.findIndex(d => d.id === draw.id);

  function calcDelay(draw) {
    if (delayCache.has(draw.id)) return delayCache.get(draw.id);
    const lastSeen = Array(cfg.tamanho).fill(null);
    const drawIdx = indexOf(draw);
    const sorteados = draw._numSet || new Set(draw.nums);

    // Percorre apenas os concursos ANTERIORES
    for (let i = 0; i < drawIdx; i++) sorted[i].nums.forEach(n => (lastSeen[n] = i));

    const result = Array(cfg.tamanho).fill(0);
    for (const n of cfg.numeros) {
      if (sorteados.has(n)) {
        // Sorteado: atraso antes de sair
        result[n] = lastSeen[n] === null ? drawIdx : drawIdx - lastSeen[n] - 1;
      } else {
        // Não sorteado: atraso incluindo o atual
        result[n] = lastSeen[n] === null ? drawIdx + 1 : drawIdx - lastSeen[n];
      }
    }
    delayCache.set(draw.id, result);
    return result;
  }

  return { sorted, indexOf, calcDelay };
}

const colorCache = new Map();
export function delayColor(delay, maxDelay) {
  const key = `${delay}:${maxDelay}`;
  if (colorCache.has(key)) return colorCache.get(key);
  let v;
  if (maxDelay === 0) {
    v = { bg: '#f0f0f0', text: '#888' };
  } else {
    const t = Math.min(delay / maxDelay, 1);
    let r, g, b;
    if (t < 0.33) { const f = t / 0.33; r = Math.round(20 + f * 40); g = Math.round(20 + f * 30); b = Math.round(80 + f * 80); }
    else if (t < 0.66) { const f = (t - 0.33) / 0.33; r = Math.round(60 + f * 140); g = Math.round(50 - f * 10); b = Math.round(160 - f * 110); }
    else { const f = (t - 0.66) / 0.34; r = Math.round(200 + f * 47); g = Math.round(40 + f * 104); b = Math.round(50 - f * 20); }
    const bright = r * 0.299 + g * 0.587 + b * 0.114;
    v = { bg: `rgb(${r},${g},${b})`, text: bright > 120 ? '#1a0800' : '#fff5e6' };
  }
  colorCache.set(key, v);
  return v;
}

/** Para cada número, quantas vezes saiu em dois sorteios seguidos. */
export function computeConsecutivos(base, cfg) {
  const total = Array(cfg.tamanho).fill(0);
  const consec = Array(cfg.tamanho).fill(0);
  for (let i = 0; i < base.length; i++) {
    base[i].nums.forEach(n => {
      total[n]++;
      if (i > 0 && (base[i - 1]._numSet || new Set(base[i - 1].nums)).has(n)) consec[n]++;
    });
  }
  const ranking = cfg.numeros.map(n => ({
    n,
    total: total[n],
    consec: consec[n],
    pct: total[n] > 0 ? Math.round((consec[n] / total[n]) * 100) : 0,
  }))
    .filter(r => r.consec > 0)
    .sort((a, b) => b.pct - a.pct || b.consec - a.consec);
  const semRepeat = cfg.numeros.filter(n => consec[n] === 0);
  return { ranking, semRepeat };
}
