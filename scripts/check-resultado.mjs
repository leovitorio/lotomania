/* Robô: busca o resultado mais recente da Lotomania, completa os concursos
   que faltam no Supabase e notifica os aparelhos inscritos.

   Uso:
     npm run resultado              busca, salva e notifica
     npm run resultado -- --simular mostra o que faria, sem gravar nem notificar
     npm run notificar-teste        só envia uma notificação de teste */
import fs from 'node:fs';
import postgres from 'postgres';
import * as webpush from 'web-push';
import { pad2, pad4, parseDraws, serializeDraws } from '../src/lib/draws.js';
import { VAPID_PUBLIC_KEY } from '../src/lib/vapid.js';

if (fs.existsSync('.env')) process.loadEnvFile('.env');
const SIMULAR = process.argv.includes('--simular');
const TESTE = process.argv.includes('--teste');
const APP_URL = 'https://leovitorio.github.io/lotomania/';

const { DATABASE_URL, VAPID_PRIVATE_KEY } = process.env;
if (!DATABASE_URL || DATABASE_URL.includes('SUA_SENHA_AQUI')) throw new Error('Defina DATABASE_URL (.env ou secret SUPABASE_DB_URL).');

/* ── Fontes do resultado: Caixa (oficial) e uma API pública de reserva ── */
async function getJson(url) {
  const r = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${url} → HTTP ${r.status}`);
  return r.json();
}

async function buscarConcurso(numero) {
  const fontes = [
    async () => {
      const j = await getJson(`https://servicebus2.caixa.gov.br/portaldeloterias/api/lotomania/${numero ?? ''}`);
      return { id: j.numero, nums: j.listaDezenas.map(Number), data: j.dataApuracao };
    },
    async () => {
      const j = await getJson(`https://loteriascaixa-api.herokuapp.com/api/lotomania/${numero ?? 'latest'}`);
      return { id: j.concurso, nums: j.dezenas.map(Number), data: j.data };
    },
  ];
  for (const fonte of fontes) {
    try {
      const r = await fonte();
      if (r.id && r.nums?.length === 20) return r;
    } catch (e) {
      console.warn('  fonte falhou:', e.message);
    }
  }
  return null;
}

/* ── Notificações ── */
async function notificar(sql, payload) {
  if (!VAPID_PRIVATE_KEY) { console.warn('VAPID_PRIVATE_KEY ausente — notificações não enviadas.'); return; }
  webpush.setVapidDetails('https://github.com/leovitorio/lotomania', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  const subs = await sql`select endpoint, p256dh, auth from public.push_subscriptions`;
  let ok = 0, removidas = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload));
      ok++;
    } catch (e) {
      // 404/410: inscrição expirada · 401/403: inscrição feita com outra chave VAPID
      if ([401, 403, 404, 410].includes(e.statusCode)) {
        await sql`delete from public.push_subscriptions where endpoint = ${s.endpoint}`;
        removidas++;
      } else {
        console.warn('  envio falhou:', e.statusCode, e.body || e.message);
      }
    }
  }
  console.log(`Notificações: ${ok} enviada(s) de ${subs.length}${removidas ? `, ${removidas} inscrição(ões) inválida(s) removida(s)` : ''}.`);
}

const sql = postgres(DATABASE_URL, { ssl: 'require', max: 1, onnotice: () => {} });
try {
  if (TESTE) {
    await notificar(sql, { title: '🔔 Lotomania', body: 'Notificações funcionando! Você será avisado quando sair resultado.', url: APP_URL, tag: 'teste' });
  } else {
    const [linha] = await sql`select conteudo from public.lotomania_resultados where id = 1`;
    const existentes = parseDraws(linha?.conteudo || '');
    const ids = new Set(existentes.map(d => d.id));
    const maxId = existentes.reduce((m, d) => Math.max(m, d.id), 0);

    const ultimo = await buscarConcurso();
    if (!ultimo) throw new Error('Nenhuma fonte de resultado respondeu.');
    console.log(`Último concurso publicado: ${ultimo.id} · no banco: ${maxId}`);

    if (ultimo.id <= maxId) {
      console.log('Nada novo.');
    } else {
      // Completa a sequência (no máximo 50 por execução)
      const novos = [];
      for (let n = Math.max(maxId + 1, ultimo.id - 49); n <= ultimo.id; n++) {
        if (ids.has(n)) continue;
        const d = n === ultimo.id ? ultimo : await buscarConcurso(n);
        if (!d) { console.warn(`  concurso ${n} indisponível, paro aqui.`); break; }
        novos.push(d);
        console.log(`  + ${pad4(d.id)}: ${d.nums.map(pad2).join(' ')}`);
      }

      if (novos.length && !SIMULAR) {
        const todos = [...existentes, ...novos.map(({ id, nums, data }) => (data ? { id, nums, data } : { id, nums }))].sort((a, b) => a.id - b.id);
        await sql`update public.lotomania_resultados set conteudo = ${serializeDraws(todos)}, atualizado_em = now() where id = 1`;
        console.log(`Salvo no Supabase: ${novos.length} concurso(s) novo(s).`);

        const ult = novos[novos.length - 1];
        await notificar(sql, {
          title: novos.length > 1 ? `🎱 ${novos.length} concursos novos (até o ${pad4(ult.id)})` : `🎱 Saiu o concurso ${pad4(ult.id)}`,
          body: ult.nums.slice().sort((a, b) => a - b).map(pad2).join(' '),
          url: APP_URL,
          tag: `resultado-${ult.id}`,
        });
      } else if (SIMULAR) {
        console.log(`(simulação) gravaria ${novos.length} concurso(s) e notificaria.`);
      }
    }
  }
} finally {
  await sql.end();
}
