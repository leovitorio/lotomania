/* Robô: busca o resultado mais recente da Lotomania, completa os concursos
   que faltam no Supabase e notifica os aparelhos inscritos.

   Uso:
     npm run resultado              busca, salva e notifica
     npm run resultado -- --simular mostra o que faria, sem gravar nem notificar
     npm run notificar-teste        só envia uma notificação de teste */
import fs from 'node:fs';
import postgres from 'postgres';
import * as webpush from 'web-push';
import { pad2, pad4 } from '../src/lib/draws.js';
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

/* ── Conferência dos jogos cadastrados: prêmio (15–20 ou 0) e sem prêmio (1–14) ── */
const FAIXAS_PREMIO = new Set([0, 15, 16, 17, 18, 19, 20]);

async function conferirJogos(sql, draws) {
  const jogos = await sql`select id, nome, numeros from public.lotomania_jogos order by id`;
  return draws.map(d => {
    const sorteados = new Set(d.nums);
    const res = jogos.map(j => ({ draw: d, jogo: j, acertos: j.numeros.filter(n => sorteados.has(n)).length }));
    return { draw: d, premios: res.filter(r => FAIXAS_PREMIO.has(r.acertos)), semPremio: res.filter(r => !FAIXAS_PREMIO.has(r.acertos)) };
  });
}

function mensagemResumo(draw, semPremio) {
  const lista = semPremio.map(r => `${r.jogo.nome || 'Sem nome'}: ${r.acertos}`).join(' · ');
  return { title: `📋 Seus jogos no concurso ${pad4(draw.id)}`, body: `${lista} — sem prêmio desta vez` };
}

function mensagemPremio({ draw, jogo, acertos }) {
  const nome = jogo.nome || 'Sem nome';
  const concurso = pad4(draw.id);
  // 0 e 20 acertos: notificação especial (fica na tela, vibra diferente, abre com comemoração)
  const especial = { especial: true, url: `${APP_URL}?jackpot=${draw.id}` };
  if (acertos === 20) return { ...especial, title: '🏆 PRÊMIO MÁXIMO! 20 acertos!', body: `Seu jogo "${nome}" acertou os 20 números no concurso ${concurso}!` };
  if (acertos === 0) return { ...especial, title: '🏆 PRÊMIO MÁXIMO! Zero acertos!', body: `Seu jogo "${nome}" não acertou nenhum número no concurso ${concurso} — isso também é prêmio máximo!` };
  return { title: `🎉 ${acertos} acertos no concurso ${concurso}!`, body: `Seu jogo "${nome}" fez ${acertos} acertos e está premiado!` };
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
  const iConferir = process.argv.indexOf('--conferir');
  if (iConferir > -1) {
    const n = Number(process.argv[iConferir + 1]);
    const [r] = await sql`select id, numeros from public.lotomania_sorteios where id = ${n}`;
    if (!r) throw new Error(`concurso ${n} não encontrado`);
    const [c] = await conferirJogos(sql, [{ id: r.id, nums: r.numeros }]);
    for (const x of [...c.premios, ...c.semPremio]) console.log(`  ${FAIXAS_PREMIO.has(x.acertos) ? '🎉' : '  '} ${x.jogo.nome}: ${x.acertos} acertos`);
    if (process.argv.includes('--notificar')) {
      for (const p of c.premios) await notificar(sql, { url: APP_URL, ...mensagemPremio(p), tag: `premio-${p.draw.id}-${p.jogo.id}` });
      if (c.semPremio.length) await notificar(sql, { ...mensagemResumo(c.draw, c.semPremio), url: APP_URL, tag: `jogos-${c.draw.id}` });
    }
  } else if (TESTE && process.argv.includes('--jackpot')) {
    await notificar(sql, { title: '🏆 (TESTE) PRÊMIO MÁXIMO! 20 acertos!', body: 'Assim chega o aviso de 0 ou 20 acertos. Toque para ver a comemoração.', url: `${APP_URL}?jackpot=teste`, tag: 'teste-jackpot', especial: true });
  } else if (TESTE) {
    await notificar(sql, { title: '🔔 Lotomania', body: 'Notificações funcionando! Você será avisado quando sair resultado.', url: APP_URL, tag: 'teste' });
  } else {
    const ids = new Set((await sql`select id from public.lotomania_sorteios`).map(r => r.id));
    const maxId = Math.max(0, ...ids);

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
        const linhas = novos.map(d => ({ id: d.id, numeros: d.nums, data: d.data ? d.data.split('/').reverse().join('-') : null }));
        await sql`insert into public.lotomania_sorteios ${sql(linhas, 'id', 'numeros', 'data')} on conflict (id) do nothing`;
        console.log(`Salvo no Supabase: ${novos.length} concurso(s) novo(s).`);

        const ult = novos[novos.length - 1];
        const conferencia = await conferirJogos(sql, novos);
        await notificar(sql, {
          title: novos.length > 1 ? `🎱 ${novos.length} concursos novos (até o ${pad4(ult.id)})` : `🎱 Saiu o concurso ${pad4(ult.id)}`,
          body: ult.nums.slice().sort((a, b) => a - b).map(pad2).join(' '),
          url: APP_URL,
          tag: `resultado-${ult.id}`,
        });
        for (const c of conferencia) {
          for (const p of c.premios) {
            console.log(`  🎉 prêmio: jogo "${p.jogo.nome}" — ${p.acertos} acertos no ${pad4(p.draw.id)}`);
            await notificar(sql, { url: APP_URL, ...mensagemPremio(p), tag: `premio-${p.draw.id}-${p.jogo.id}` });
          }
          if (c.semPremio.length) {
            console.log(`  📋 resumo ${pad4(c.draw.id)}: ${c.semPremio.length} jogo(s) sem prêmio`);
            await notificar(sql, { ...mensagemResumo(c.draw, c.semPremio), url: APP_URL, tag: `jogos-${c.draw.id}` });
          }
        }
      } else if (SIMULAR) {
        const conferencia = await conferirJogos(sql, novos);
        const nPremios = conferencia.reduce((t, c) => t + c.premios.length, 0);
        console.log(`(simulação) gravaria ${novos.length} concurso(s), notificaria o resultado, ${nPremios} prêmio(s) e o resumo dos jogos.`);
      }
    }
  }
} finally {
  await sql.end();
}
