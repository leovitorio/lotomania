// Importa o histórico completo de uma loteria para <loteria>_sorteios.
// Uso: node scripts/importar-historico.mjs lotofacil [arquivo.json]
// Sem arquivo, baixa de loteriascaixa-api.herokuapp.com. Não sobrescreve concursos existentes.
import { readFileSync } from 'node:fs';
import postgres from 'postgres';
import { LOTERIAS } from '../src/lib/loterias.js';

try { process.loadEnvFile(); } catch { /* sem .env: usa variáveis do ambiente */ }

const [id, arquivo] = process.argv.slice(2);
const cfg = LOTERIAS[id];
if (!cfg) { console.error('Informe a loteria:', Object.keys(LOTERIAS).join(' | ')); process.exit(1); }
if (!process.env.DATABASE_URL) { console.error('DATABASE_URL não definida (.env)'); process.exit(1); }

const dados = arquivo
  ? JSON.parse(readFileSync(arquivo, 'utf8'))
  : await (await fetch(`https://loteriascaixa-api.herokuapp.com/api/${cfg.api}`)).json();

const iso = d => { const [dd, mm, aa] = String(d || '').split('/'); return aa ? `${aa}-${mm}-${dd}` : null; };
const linhas = dados
  .map(c => ({ id: Number(c.concurso), numeros: c.dezenas.map(Number), data: iso(c.data) }))
  .filter(l => l.id > 0 && l.numeros.length === cfg.sorteados);

console.log(`${cfg.nome}: ${linhas.length} concursos no arquivo`);
const sql = postgres(process.env.DATABASE_URL, { ssl: 'require', max: 1 });
try {
  let inseridos = 0;
  for (let i = 0; i < linhas.length; i += 1000) {
    const r = await sql`insert into ${sql(cfg.tabelaSorteios)} ${sql(linhas.slice(i, i + 1000), 'id', 'numeros', 'data')}
                        on conflict (id) do nothing`;
    inseridos += r.count;
  }
  const [{ total }] = await sql`select count(*)::int as total from ${sql(cfg.tabelaSorteios)}`;
  console.log(`Inseridos: ${inseridos} · total na tabela: ${total}`);
} finally {
  await sql.end();
}
