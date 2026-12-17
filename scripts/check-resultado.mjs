/* Robô: busca o resultado mais recente de cada loteria (Lotomania e Lotofácil), completa
   os concursos que faltam no Supabase e notifica os aparelhos inscritos.

   Uso:
     npm run resultado                          busca, salva e notifica (todas as loterias)
     npm run resultado -- --loteria lotofacil   só uma loteria
     npm run resultado -- --simular             mostra o que faria, sem gravar nem notificar
     npm run notificar-teste                    só envia uma notificação de teste
     node scripts/check-resultado.mjs --loteria lotofacil --conferir 3856 [--notificar]
     node scripts/check-resultado.mjs --exemplos [--loteria X]   um exemplo de cada notificação */
import fs from 'node:fs';
import postgres from 'postgres';
import * as webpush from 'web-push';
import { pad2, pad4 } from '../src/lib/draws.js';
import { VAPID_PUBLIC_KEY } from '../src/lib/vapid.js';
import { LISTA_LOTERIAS, LOTERIAS } from '../src/lib/loterias.js';

if (fs.existsSync('.env')) process.loadEnvFile('.env');
const SIMULAR = process.argv.includes('--simular');
const TESTE = process.argv.includes('--teste');
const APP_URL = 'https://leovitorio.github.io/lotomania/';
const arg = nome => { const i = process.argv.indexOf(nome); return i > -1 ? process.argv[i + 1] : undefined; };
const LOTERIA_ARG = arg('--loteria');
if (LOTERIA_ARG && !LOTERIAS[LOTERIA_ARG]) throw new Error(`Loteria desconhecida: ${LOTERIA_ARG}`);
const urlApp = (cfg, extra = '') => `${APP_URL}?loteria=${cfg.id}${extra}`;
// Título no tema da loteria ("🟣 Lotofácil · 🎱 Saiu o concurso 3856"); `loteria` escolhe ícone e banner no aparelho
const titulo = (cfg, emoji, texto) => `${cfg.marcador} ${cfg.nome} · ${emoji} ${texto}`;

const { DATABASE_URL, VAPID_PRIVATE_KEY } = process.env;
if (!DATABASE_URL || DATABASE_URL.includes('SUA_SENHA_AQUI')) throw new Error('Defina DATABASE_URL (.env ou secret SUPABASE_DB_URL).');

/* ── Fontes do resultado: Caixa (oficial) e uma API pública de reserva ── */
async function getJson(url) {
  const r = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${url} → HTTP ${r.status}`);
  return r.json();
}

async function buscarConcurso(cfg, numero) {
  const fontes = [
    async () => {
      const j = await getJson(`https://servicebus2.caixa.gov.br/portaldeloterias/api/${cfg.api}/${numero ?? ''}`);
      return { id: j.numero, nums: j.listaDezenas.map(Number), data: j.dataApuracao };
    },
    async () => {
      const j = await getJson(`https://loteriascaixa-api.herokuapp.com/api/${cfg.api}/${numero ?? 'latest'}`);
      return { id: j.concurso, nums: j.dezenas.map(Number), data: j.data };
    },
  ];
  for (const fonte of fontes) {
    try {
      const r = await fonte();
      if (r.id && r.nums?.length === cfg.sorteados) return r;
    } catch (e) {
      console.warn('  fonte falhou:', e.message);
    }
  }
  return null;
}

/* ── Conferência dos jogos cadastrados: premiados (faixas da loteria) e sem prêmio ── */
async function conferirJogos(sql, cfg, draws) {
  const jogos = await sql`select id, nome, numeros from public.jogos where loteria = ${cfg.id} order by id`;
  return draws.map(d => {
    const sorteados = new Set(d.nums);
    const res = jogos.map(j => ({ cfg, draw: d, jogo: j, acertos: j.numeros.filter(n => sorteados.has(n)).length }));
    return { draw: d, premios: res.filter(r => cfg.premios[r.acertos]), semPremio: res.filter(r => !cfg.premios[r.acertos]) };
  });
}

function mensagemResumo(cfg, draw, semPremio) {
  const lista = semPremio.map(r => `${r.jogo.nome || 'Sem nome'}: ${r.acertos}`).join(' · ');
  return { loteria: cfg.id, imagem: false, title: titulo(cfg, '📋', `Seus jogos no concurso ${pad4(draw.id)}`), body: `${lista} — sem prêmio desta vez` };
}

function mensagemPremio({ cfg, draw, jogo, acertos }) {
  const nome = jogo.nome || 'Sem nome';
  const concurso = pad4(draw.id);
  // Prêmio máximo (Lotomania 0/20, Lotofácil 15): notificação especial (fica na tela, vibra diferente, abre com comemoração)
  if (cfg.premios[acertos]?.especial) {
    const especial = { loteria: cfg.id, especial: true, url: urlApp(cfg, `&jackpot=${draw.id}`) };
    if (acertos === 0) return { ...especial, title: titulo(cfg, '🏆', 'PRÊMIO MÁXIMO! Zero acertos!'), body: `Seu jogo "${nome}" não acertou nenhum número no concurso ${concurso} — isso também é prêmio máximo!` };
    return { ...especial, title: titulo(cfg, '🏆', `PRÊMIO MÁXIMO! ${acertos} acertos!`), body: `Seu jogo "${nome}" acertou os ${acertos} números no concurso ${concurso}!` };
  }
  return { loteria: cfg.id, url: urlApp(cfg), title: titulo(cfg, '🎉', `${acertos} acertos no concurso ${concurso}!`), body: `Seu jogo "${nome}" fez ${acertos} acertos e está premiado!` };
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

/** Completa os concursos que faltam de uma loteria, notifica o resultado e confere os jogos. */
async function processarLoteria(sql, cfg) {
  console.log(`\n── ${cfg.nome} ──`);
  const ids = new Set((await sql`select id from public.sorteios where loteria = ${cfg.id}`).map(r => r.id));
  const maxId = Math.max(0, ...ids);

  const ultimo = await buscarConcurso(cfg);
  if (!ultimo) throw new Error('Nenhuma fonte de resultado respondeu.');
  console.log(`Último concurso publicado: ${ultimo.id} · no banco: ${maxId}`);
  if (ultimo.id <= maxId) { console.log('Nada novo.'); return; }

  // Completa a sequência (no máximo 50 por execução)
  const novos = [];
  for (let n = Math.max(maxId + 1, ultimo.id - 49); n <= ultimo.id; n++) {
    if (ids.has(n)) continue;
    const d = n === ultimo.id ? ultimo : await buscarConcurso(cfg, n);
    if (!d) { console.warn(`  concurso ${n} indisponível, paro aqui.`); break; }
    novos.push(d);
    console.log(`  + ${pad4(d.id)}: ${d.nums.map(pad2).join(' ')}`);
  }
  if (!novos.length) return;

  const conferencia = await conferirJogos(sql, cfg, novos);
  if (SIMULAR) {
    const nPremios = conferencia.reduce((t, c) => t + c.premios.length, 0);
    console.log(`(simulação) gravaria ${novos.length} concurso(s), notificaria o resultado, ${nPremios} prêmio(s) e o resumo dos jogos.`);
    return;
  }

  const linhas = novos.map(d => ({ loteria: cfg.id, id: d.id, numeros: d.nums, data: d.data ? d.data.split('/').reverse().join('-') : null }));
  await sql`insert into public.sorteios ${sql(linhas, 'loteria', 'id', 'numeros', 'data')} on conflict (loteria, id) do nothing`;
  console.log(`Salvo no Supabase: ${novos.length} concurso(s) novo(s).`);

  const ult = novos[novos.length - 1];
  await notificar(sql, {
    loteria: cfg.id,
    title: novos.length > 1
      ? titulo(cfg, '🎱', `${novos.length} concursos novos (até o ${pad4(ult.id)})`)
      : titulo(cfg, '🎱', `Saiu o concurso ${pad4(ult.id)}`),
    body: ult.nums.slice().sort((a, b) => a - b).map(pad2).join(' '),
    url: urlApp(cfg),
    tag: `resultado-${cfg.id}-${ult.id}`,
  });
  await notificarConferencia(sql, cfg, conferencia);
}

async function notificarConferencia(sql, cfg, conferencia) {
  for (const c of conferencia) {
    for (const p of c.premios) {
      console.log(`  🎉 prêmio: jogo "${p.jogo.nome}" — ${p.acertos} acertos no ${pad4(p.draw.id)}`);
      await notificar(sql, { ...mensagemPremio(p), tag: `premio-${cfg.id}-${p.draw.id}-${p.jogo.id}` });
    }
    if (c.semPremio.length) {
      console.log(`  📋 resumo ${pad4(c.draw.id)}: ${c.semPremio.length} jogo(s) sem prêmio`);
      await notificar(sql, { ...mensagemResumo(cfg, c.draw, c.semPremio), url: urlApp(cfg), tag: `jogos-${cfg.id}-${c.draw.id}` });
    }
  }
}

/** Envia um exemplo de cada notificação de cada loteria, com os textos reais do robô. */
async function enviarExemplos(sql) {
  const pausa = () => new Promise(r => setTimeout(r, 2500)); // dá tempo de ver cada uma
  const ex = p => ({ ...p, title: `[Exemplo] ${p.title}`, tag: `exemplo-${p.tag}` });
  const todas = [];
  for (const cfg of LISTA_LOTERIAS.filter(l => !LOTERIA_ARG || l.id === LOTERIA_ARG)) {
    const [r] = await sql`select id, numeros from public.sorteios where loteria = ${cfg.id} order by id desc limit 1`;
    const draw = { id: r.id, nums: r.numeros };
    const jogo = (nome, id) => ({ id, nome });
    const dezenas = draw.nums.slice().sort((a, b) => a - b).map(pad2).join(' ');
    todas.push(
      { ...ex({ loteria: cfg.id, title: titulo(cfg, '🎱', `Saiu o concurso ${pad4(draw.id)}`), body: dezenas, url: urlApp(cfg), tag: `resultado-${cfg.id}` }), tipo: `${cfg.nome} · resultado` },
      { ...ex({ loteria: cfg.id, title: titulo(cfg, '🎱', `3 concursos novos (até o ${pad4(draw.id)})`), body: dezenas, url: urlApp(cfg), tag: `varios-${cfg.id}` }), tipo: `${cfg.nome} · vários concursos` },
    );
    for (const acertos of cfg.faixasPremio) {
      const p = mensagemPremio({ cfg, draw, jogo: jogo(`Jogo exemplo`, acertos), acertos });
      todas.push({ ...ex({ ...p, tag: `premio-${cfg.id}-${acertos}` }), tipo: `${cfg.nome} · ${acertos} acertos${p.especial ? ' (especial)' : ''}` });
    }
    const semPremio = [3, 7].map((a, i) => ({ jogo: jogo(`Jogo ${i + 1}`, i), acertos: cfg.premioMinimo - a }));
    todas.push({ ...ex({ ...mensagemResumo(cfg, draw, semPremio), url: urlApp(cfg), tag: `resumo-${cfg.id}` }), tipo: `${cfg.nome} · resumo sem prêmio` });
  }
  todas.push({ ...ex({ title: '🔔 Loterias', body: 'Notificações funcionando! Você será avisado quando sair resultado da Lotomania e da Lotofácil.', url: APP_URL, tag: 'teste' }), tipo: 'Geral · teste' });
  for (const [i, { tipo, ...payload }] of todas.entries()) {
    console.log(`${String(i + 1).padStart(2)}. ${tipo}: ${payload.title}`);
    await notificar(sql, payload);
    if (i < todas.length - 1) await pausa();
  }
}

const sql = postgres(DATABASE_URL, { ssl: 'require', max: 1, onnotice: () => {} });
try {
  const conferir = arg('--conferir');
  if (conferir) {
    const cfg = LOTERIAS[LOTERIA_ARG || 'lotomania'];
    const [r] = await sql`select id, numeros from public.sorteios where loteria = ${cfg.id} and id = ${Number(conferir)}`;
    if (!r) throw new Error(`concurso ${conferir} não encontrado (${cfg.nome})`);
    const conferencia = await conferirJogos(sql, cfg, [{ id: r.id, nums: r.numeros }]);
    const [c] = conferencia;
    for (const x of [...c.premios, ...c.semPremio]) console.log(`  ${cfg.premios[x.acertos] ? '🎉' : '  '} ${x.jogo.nome}: ${x.acertos} acertos`);
    if (process.argv.includes('--notificar')) await notificarConferencia(sql, cfg, conferencia);
  } else if (process.argv.includes('--exemplos')) {
    await enviarExemplos(sql);
  } else if (TESTE && process.argv.includes('--jackpot')) {
    const cfg = LOTERIAS[LOTERIA_ARG || 'lotomania'];
    await notificar(sql, { loteria: cfg.id, title: titulo(cfg, '🏆', '(TESTE) PRÊMIO MÁXIMO!'), body: 'Assim chega o aviso de prêmio máximo. Toque para ver a comemoração.', url: urlApp(cfg, '&jackpot=teste'), tag: 'teste-jackpot', especial: true });
  } else if (TESTE) {
    await notificar(sql, { title: '🔔 Loterias', body: 'Notificações funcionando! Você será avisado quando sair resultado da Lotomania e da Lotofácil.', url: APP_URL, tag: 'teste' });
  } else {
    let falhas = 0;
    for (const cfg of LISTA_LOTERIAS.filter(l => !LOTERIA_ARG || l.id === LOTERIA_ARG)) {
      try {
        await processarLoteria(sql, cfg);
      } catch (e) {
        falhas++;
        console.error(`${cfg.nome}: ${e.message}`);
      }
    }
    if (falhas) process.exitCode = 1;
  }
} finally {
  await sql.end();
}
