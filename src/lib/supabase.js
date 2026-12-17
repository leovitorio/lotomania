import { showToast } from './toast.js';

const SB_URL = 'https://gkrcfnnhbxrcxnyjnukw.supabase.co';
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdrcmNmbm5oYnhyY3hueWpudWt3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAxNzY0OTksImV4cCI6MjA5NTc1MjQ5OX0.Wq__A2XOmo4u_0KMRcs6VEvwklYLBWIBagGMn3LLsPk';
const SB_HDR = { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` };

export async function sbGet(table, query = '') {
  try {
    const r = await fetch(`${SB_URL}/rest/v1/${table}${query}`, { headers: SB_HDR });
    if (!r.ok) {
      console.error(`sbGet ${table}:`, r.status, await r.text());
      return null;
    }
    return await r.json();
  } catch (e) {
    console.error(`sbGet ${table} network:`, e);
    return null;
  }
}

export async function sbUpsert(table, body) {
  try {
    const r = await fetch(`${SB_URL}/rest/v1/${table}`, {
      method: 'POST',
      headers: { ...SB_HDR, Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify(body),
    });
    if (!r.ok) {
      const err = await r.text();
      console.error(`sbUpsert ${table}:`, r.status, err);
      showToast(`⚠️ Supabase erro ${r.status}: ${err.slice(0, 80)}`);
      return false;
    }
    return true;
  } catch (e) {
    console.error(`sbUpsert ${table} network:`, e);
    return false;
  }
}

export async function sbDelete(table, filtro) {
  try {
    const r = await fetch(`${SB_URL}/rest/v1/${table}?${filtro}`, { method: 'DELETE', headers: SB_HDR });
    if (!r.ok) {
      console.error(`sbDelete ${table}:`, r.status, await r.text());
      return false;
    }
    return true;
  } catch (e) {
    console.error(`sbDelete ${table} network:`, e);
    return false;
  }
}

/* ── Jogos ── */
export async function fetchJogos(cfg) {
  const data = await sbGet('jogos', `?loteria=eq.${cfg.id}&order=id.asc`);
  if (!Array.isArray(data)) return null; // falhou: mantém o cache local
  return data.map(j => ({ id: j.id, nome: j.nome, nums: j.numeros, criadoEm: j.criado_em }));
}

export const saveJogo = (cfg, jogo) =>
  sbUpsert('jogos', { id: jogo.id, loteria: cfg.id, nome: jogo.nome, numeros: jogo.nums, criado_em: jogo.criadoEm });

export const removeJogo = (cfg, id) => sbDelete('jogos', `loteria=eq.${cfg.id}&id=eq.${id}`);

/** Remove a inscrição deste aparelho (função do banco que só apaga o endpoint informado). */
export async function removeSubscription(endpoint) {
  try {
    const r = await fetch(`${SB_URL}/rest/v1/rpc/remover_inscricao_push`, {
      method: 'POST', headers: SB_HDR, body: JSON.stringify({ p_endpoint: endpoint }),
    });
    return r.ok;
  } catch {
    return false;
  }
}

/* ── Notificações: inscrição do aparelho (só INSERT é permitido à chave anon) ── */
export async function saveSubscription(sub) {
  try {
    const r = await fetch(`${SB_URL}/rest/v1/push_subscriptions`, {
      method: 'POST',
      headers: { ...SB_HDR, Prefer: 'return=minimal' },
      body: JSON.stringify(sub),
    });
    // 409 = aparelho já inscrito (endpoint repetido): está tudo certo
    if (r.ok || r.status === 409) return true;
    console.error('saveSubscription:', r.status, await r.text());
    return false;
  } catch (e) {
    console.error('saveSubscription network:', e);
    return false;
  }
}

/* ═══════════════════════════════════════
   SORTEIOS — uma linha por concurso (tabela sorteios, coluna loteria)
═══════════════════════════════════════ */
const PAGINA = 1000; // limite de linhas por pedido do Supabase

const isoParaBr = iso => (iso ? iso.split('-').reverse().join('/') : undefined);
const brParaIso = br => (br ? br.split('/').reverse().join('-') : null);

const linhaParaDraw = r => (r.data ? { id: r.id, nums: r.numeros, data: isoParaBr(r.data) } : { id: r.id, nums: r.numeros });
const drawParaLinha = (cfg, d) => ({ loteria: cfg.id, id: d.id, numeros: d.nums, data: brParaIso(d.data) });

/** { versao, total } — consulta levíssima para saber se algo mudou. */
export async function fetchVersaoSorteios(cfg) {
  try {
    const r = await fetch(`${SB_URL}/rest/v1/rpc/sorteios_versao`, {
      method: 'POST', headers: SB_HDR, body: JSON.stringify({ p_loteria: cfg.id }),
    });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

/** Todos os concursos (em blocos paralelos) ou só os alterados depois de `desde`. */
export async function fetchSorteios(cfg, { total = 0, desde = null } = {}) {
  const base = `${SB_URL}/rest/v1/sorteios?select=id,numeros,data&loteria=eq.${cfg.id}&order=id`;
  const filtro = desde ? `&atualizado_em=gt.${encodeURIComponent(desde)}` : '';
  const paginas = desde ? 1 : Math.max(1, Math.ceil(total / PAGINA));
  const resps = await Promise.all(
    Array.from({ length: paginas }, async (_, i) => {
      const r = await fetch(`${base}${filtro}&limit=${PAGINA}&offset=${i * PAGINA}`, { headers: SB_HDR });
      if (!r.ok) throw new Error(`fetchSorteios HTTP ${r.status}`);
      return r.json();
    })
  );
  const linhas = resps.flat();
  // Delta com mais de 1000 alterações: busca o restante
  if (desde && linhas.length === PAGINA) return fetchSorteios(cfg, { total: total || PAGINA * 2 });
  return linhas.map(linhaParaDraw);
}

/** Grava (insere ou atualiza) concursos, em blocos. */
export async function upsertSorteios(cfg, draws) {
  for (let i = 0; i < draws.length; i += 500) {
    const r = await fetch(`${SB_URL}/rest/v1/sorteios?on_conflict=loteria,id`, {
      method: 'POST',
      headers: { ...SB_HDR, Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(draws.slice(i, i + 500).map(d => drawParaLinha(cfg, d))),
    }).catch(() => null);
    if (!r?.ok) {
      if (r) showToast(`⚠️ Supabase erro ${r.status}`);
      return false;
    }
  }
  return true;
}

export async function deleteSorteio(cfg, id) {
  return sbDelete('sorteios', `loteria=eq.${cfg.id}&id=eq.${id}`);
}
