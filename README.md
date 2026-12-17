# Loterias (Lotomania · Lotofácil)

App de resultados, atraso e análise da **Lotomania** e da **Lotofácil** — React + Vite, dados no Supabase.

## Loterias

Tudo que muda entre as loterias (números, quantidade sorteada, faixas de prêmio, cores,
tabelas) está em `src/lib/loterias.js`, usado pelo app e pelo robô. No primeiro acesso o
app pergunta qual loteria acompanhar; o botão no topo (ou "Loteria" na barra inferior do
celular) troca a qualquer momento. Os dados ficam em duas tabelas com a coluna `loteria` (`sorteios` e `jogos`);
uma loteria nova precisa só da configuração e da importação do histórico.

Importar o histórico completo de uma loteria (não sobrescreve concursos existentes):

```bash
npm run importar -- lotofacil
```

## Desempenho

- Uma linha por concurso (tabela `sorteios`): salvar envia só o concurso alterado.
- O app abre instantaneamente com o cache do aparelho e sincroniza em segundo plano,
  baixando só o que mudou (função `sorteios_versao(loteria)` + filtro por `atualizado_em`).
- Gravação otimista: a tela muda na hora e desfaz se o servidor recusar.
- Scroll infinito + `content-visibility` (cards fora da tela não são desenhados).
- Telas pesadas carregadas sob demanda; service worker guarda os arquivos do app (abre offline).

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

## Notificações no celular

- O app é instalável (PWA). O sininho 🔔 no topo mostra os concursos novos
  e tem o botão para ativar as notificações neste aparelho.
- **Android:** funciona direto no Chrome.
- **iPhone (iOS 16.4+):** primeiro Compartilhar → "Adicionar à Tela de Início",
  depois abra pelo ícone e ative pelo sininho.
- O robô `.github/workflows/resultado.yml` roda nas noites de sorteio, busca o
  resultado oficial de cada loteria, salva no Supabase e notifica os aparelhos inscritos.

Secrets necessários no GitHub: `SUPABASE_DB_URL` e `VAPID_PRIVATE_KEY`.

Comandos locais (usam o `.env`):

```bash
npm run resultado -- --simular   # mostra o que faria, sem gravar
npm run resultado                # busca, salva e notifica
npm run notificar-teste          # envia uma notificação de teste
```
