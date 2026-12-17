/* Sincronização incremental dos sorteios: compara a "versão" do servidor com a local
   e baixa só o que mudou. Exclusões são detectadas pela diferença no total. */
import { fetchSorteios, fetchVersaoSorteios } from './supabase.js';
import { gravarCacheSorteios } from './cache.js';

/**
 * @param local { versao, total, draws } | null
 * @returns { versao, total, draws, mudou } | null (servidor indisponível)
 */
export async function sincronizarSorteios(cfg, local) {
  const v = await fetchVersaoSorteios(cfg);
  if (!v) return null;
  if (local && local.versao === v.versao && local.total === v.total) return { ...local, mudou: false };

  let draws;
  if (local?.versao && v.total) {
    const delta = await fetchSorteios(cfg, { desde: local.versao, total: v.total });
    const mapa = new Map(local.draws.map(d => [d.id, d]));
    delta.forEach(d => mapa.set(d.id, d));
    draws = [...mapa.values()];
    if (draws.length !== v.total) draws = await fetchSorteios(cfg, { total: v.total }); // houve exclusão
  } else {
    draws = v.total ? await fetchSorteios(cfg, { total: v.total }) : [];
  }
  draws.sort((a, b) => a.id - b.id);

  const estado = { versao: v.versao, total: v.total, draws };
  gravarCacheSorteios(cfg, estado);
  return { ...estado, mudou: true };
}
