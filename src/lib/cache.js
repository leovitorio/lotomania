/* Cache local (no aparelho) para o app abrir instantaneamente.
   Os dados são revalidados com o Supabase em segundo plano. */
const K_SORTEIOS = cfg => `${cfg.id}:cache:sorteios:v1`;
const K_JOGOS = cfg => `${cfg.id}:cache:jogos:v1`;

function ler(chave) {
  try {
    return JSON.parse(localStorage.getItem(chave));
  } catch {
    return null;
  }
}

function gravar(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    /* cota cheia ou modo privado: segue sem cache */
  }
}

/** { versao, total, draws: [{id, nums, data}] } | null */
export function lerCacheSorteios(cfg) {
  const c = ler(K_SORTEIOS(cfg));
  if (!c?.linhas) return null;
  return {
    versao: c.versao,
    total: c.total,
    draws: c.linhas.map(([id, nums, data]) => (data ? { id, nums, data } : { id, nums })),
  };
}

export function gravarCacheSorteios(cfg, { versao, total, draws }) {
  // formato compacto: [id, nums, data]
  gravar(K_SORTEIOS(cfg), { versao, total, linhas: draws.map(d => (d.data ? [d.id, d.nums, d.data] : [d.id, d.nums])) });
}

export const lerCacheJogos = cfg => ler(K_JOGOS(cfg));
export const gravarCacheJogos = (cfg, jogos) => gravar(K_JOGOS(cfg), jogos);
