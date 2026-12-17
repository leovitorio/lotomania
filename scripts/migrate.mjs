/* Aplica as migrações de supabase/migrations que ainda não rodaram.
   Uso: npm run migrate  (lê DATABASE_URL do arquivo .env) */
import fs from 'node:fs';
import path from 'node:path';
import postgres from 'postgres';

if (fs.existsSync('.env')) process.loadEnvFile('.env');
const url = process.env.DATABASE_URL;
if (!url || url.includes('SUA_SENHA_AQUI')) {
  console.error('Defina DATABASE_URL no arquivo .env (veja .env.example).');
  process.exit(1);
}

const sql = postgres(url, { ssl: 'require', max: 1, onnotice: () => {} });
const dir = 'supabase/migrations';

try {
  await sql`create table if not exists public.schema_migrations (
    nome text primary key,
    aplicada_em timestamptz default now()
  )`;
  const feitas = new Set((await sql`select nome from public.schema_migrations`).map(r => r.nome));
  const arquivos = fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort();

  for (const nome of arquivos) {
    if (feitas.has(nome)) { console.log(`✓ ${nome} (já aplicada)`); continue; }
    console.log(`→ aplicando ${nome}`);
    const conteudo = fs.readFileSync(path.join(dir, nome), 'utf8');
    await sql.begin(async tx => {
      await tx.unsafe(conteudo);
      await tx`insert into public.schema_migrations (nome) values (${nome})`;
    });
  }
  console.log('Migrações em dia.');
} catch (e) {
  console.error('Erro:', e.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
