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

export async function sbDelete(table, id) {
  try {
    const r = await fetch(`${SB_URL}/rest/v1/${table}?id=eq.${id}`, { method: 'DELETE', headers: SB_HDR });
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

/* ── Resultados (linha única id=1 com o .txt inteiro) ── */
export const fetchResultados = () =>
  sbGet('lotomania_resultados', '?id=eq.1&select=conteudo,atualizado_em');

/** Só a data da última atualização (leve), para saber se precisa recarregar. */
export const fetchResultadosData = () =>
  sbGet('lotomania_resultados', '?id=eq.1&select=atualizado_em');

export const saveResultados = conteudo =>
  sbUpsert('lotomania_resultados', { id: 1, conteudo, atualizado_em: new Date().toISOString() });

/* ── Jogos ── */
export async function fetchJogos() {
  const data = await sbGet('lotomania_jogos', '?order=id.asc');
  if (!Array.isArray(data)) return [];
  return data.map(j => ({ id: j.id, nome: j.nome, nums: j.numeros, criadoEm: j.criado_em }));
}

export const saveJogo = jogo =>
  sbUpsert('lotomania_jogos', { id: jogo.id, nome: jogo.nome, numeros: jogo.nums, criado_em: jogo.criadoEm });

export const removeJogo = id => sbDelete('lotomania_jogos', id);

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
