# Lotomania

App de resultados, atraso e análise da Lotomania — React + Vite, dados no Supabase.

## Rodar localmente

```bash
npm install
npm run dev      # servidor de desenvolvimento
npm run build    # gera a versão final em dist/
```

## Estrutura

```
index.html              ponto de entrada (só carrega o React)
src/
  main.jsx              monta o app
  App.jsx               estado global, Supabase e ações
  styles/global.css     todo o CSS
  lib/                  lógica sem interface
    draws.js            parse do .txt, filtros, atraso, estatísticas
    constants.js        primos, Fibonacci, faixas de prêmio, cores
    supabase.js         acesso ao Supabase (resultados e jogos)
    celebracao.js       animação de jackpot
    toast.js            avisos na tela
  components/           peças reutilizáveis (Sidebar, Topbar, DrawCard…)
  pages/                telas: Sorteios, Meus Jogos, Análise Geral
  modals/               modais: Atraso, Jogo, Sorteio
legacy/                 versão original em arquivo único
```

## Deploy

Cada push na branch `main` gera o build e publica no GitHub Pages
(`.github/workflows/deploy.yml`).

## Banco de dados (Supabase)

Os arquivos em `supabase/migrations/` são aplicados automaticamente
(`.github/workflows/migrations.yml`) quando mudam na `main`. Cada arquivo
roda uma única vez; o controle fica na tabela `schema_migrations`.

Para criar uma nova migração, adicione um arquivo com o próximo número,
por exemplo `0002_minha_mudanca.sql`.

O workflow precisa do secret **`SUPABASE_DB_URL`** com a connection string
completa, já com a senha do banco.

### Rodar as migrações pelo seu computador

1. Copie `.env.example` para `.env` e coloque a senha do banco.
2. Rode `npm run migrate`.

O `.env` não é enviado ao GitHub (está no `.gitignore`).
