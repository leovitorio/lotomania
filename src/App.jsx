import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Sidebar, { PAGES } from './components/Sidebar.jsx';
import Topbar from './components/Topbar.jsx';
import Toast from './components/Toast.jsx';
import Sininho from './components/Sininho.jsx';
import InstalarApp from './components/InstalarApp.jsx';
import ConfirmModal from './components/ConfirmModal.jsx';
import BottomNav from './components/BottomNav.jsx';
import EscolherLoteria, { BotaoLoteria } from './components/EscolherLoteria.jsx';
import SorteiosPage from './pages/SorteiosPage.jsx';
import JogosPage from './pages/JogosPage.jsx';
import { createDrawIndex, pad4, prepareDraws } from './lib/draws.js';
import { deleteSorteio, fetchJogos, removeJogo, saveJogo, upsertSorteios } from './lib/supabase.js';
import { gravarCacheJogos, gravarCacheSorteios, lerCacheJogos, lerCacheSorteios } from './lib/cache.js';
import { sincronizarSorteios } from './lib/sync.js';
import { showToast } from './lib/toast.js';
import { useStable } from './lib/useStable.js';
import { fecharSplash } from './lib/splash.js';
import { inicializarPush } from './lib/push.js';
import { LOTERIAS, aplicarTema, lerLoteriaSalva, salvarLoteria } from './lib/loterias.js';
import { LoteriaContext, useLoteria } from './lib/loteriaContext.js';

/* Carregados só quando usados (deixa a abertura do app mais leve) */
const AnaliseGeralPage = lazy(() => import('./pages/AnaliseGeralPage.jsx'));
const AtrasoModal = lazy(() => import('./modals/AtrasoModal.jsx'));
const JogoModal = lazy(() => import('./modals/JogoModal.jsx'));
const SorteioModal = lazy(() => import('./modals/SorteioModal.jsx'));
const SugestoesModal = lazy(() => import('./modals/SugestoesModal.jsx'));

const storageOk = quando => ({ online: true, text: `Supabase · ${quando || ''}` });
const STORAGE_OFF = { online: false, text: 'Supabase indisponível' };
const fmtVersao = v => (v ? new Date(v).toLocaleString('pt-BR') : '');

/** Loteria vinda de um link (?loteria=lotofacil, usado pelas notificações) ou a escolhida antes. */
function loteriaInicial() {
  const url = new URL(location.href);
  const daUrl = LOTERIAS[url.searchParams.get('loteria')];
  if (daUrl) {
    url.searchParams.delete('loteria');
    history.replaceState(null, '', url);
    salvarLoteria(daUrl.id);
    return daUrl;
  }
  return lerLoteriaSalva();
}

export default function App() {
  const [cfg, setCfg] = useState(loteriaInicial);   // null = primeiro acesso: pergunta qual loteria
  const [escolhendo, setEscolhendo] = useState(false);
  const paginaAtual = useRef('sorteios');           // a tela continua a mesma ao trocar de loteria

  useLayoutEffect(() => { if (cfg) aplicarTema(cfg); }, [cfg]);
  useEffect(() => { if (!cfg) fecharSplash(); }, [cfg]);

  const escolher = useCallback(id => {
    salvarLoteria(id);
    setEscolhendo(false);
    setCfg(atual => (atual?.id === id ? atual : LOTERIAS[id]));
  }, []);
  const onTrocarLoteria = useCallback(() => setEscolhendo(true), []);
  const onPagina = useCallback(id => { paginaAtual.current = id; }, []);

  if (!cfg) return <EscolherLoteria primeiroAcesso onEscolher={escolher} />;

  return (
    <LoteriaContext.Provider value={cfg}>
      <Painel key={cfg.id} paginaInicial={paginaAtual.current} onPagina={onPagina} onTrocarLoteria={onTrocarLoteria} />
      {escolhendo && <EscolherLoteria atual={cfg.id} onEscolher={escolher} onClose={() => setEscolhendo(false)} />}
    </LoteriaContext.Provider>
  );
}

/** O app de uma loteria. É recriado do zero (key) quando a loteria muda. */
function Painel({ paginaInicial, onPagina, onTrocarLoteria }) {
  const cfg = useLoteria();
  /* ── Estado (começa do cache local: o app abre instantaneamente) ── */
  const cacheInicial = useMemo(() => lerCacheSorteios(cfg), [cfg]);
  const [page, setPage] = useState(paginaInicial);
  const [visitadas, setVisitadas] = useState(() => new Set(['sorteios', paginaInicial]));
  const [carregado, setCarregado] = useState(!!cacheInicial);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [draws, setDraws] = useState(() => (cacheInicial ? prepareDraws(cacheInicial.draws) : []));
  const [jogos, setJogos] = useState(() => lerCacheJogos(cfg) || []);
  const [storage, setStorage] = useState(() =>
    cacheInicial ? { online: false, text: 'Dados do aparelho · conferindo…' } : { online: false, text: 'Conectando…' }
  );
  const [jogoAtivo, setJogoAtivo] = useState(null);       // jogo comparado na tela Sorteios
  const [atrasoId, setAtrasoId] = useState(null);
  const [jogoModal, setJogoModal] = useState(null);       // { jogo } — jogo null = novo
  const [sorteioModal, setSorteioModal] = useState(null); // { draw } — draw null = novo
  const [confirm, setConfirm] = useState(null);
  const [sugestoesAbertas, setSugestoesAbertas] = useState(false);

  const sincronia = useRef(cacheInicial);  // { versao, total, draws } do último sync
  const drawsRef = useRef(draws);
  drawsRef.current = draws;

  const index = useMemo(() => createDrawIndex(draws, cfg), [draws, cfg]);
  const existingIds = useMemo(() => new Set(draws.map(d => d.id)), [draws]);
  const atrasoDraw = useMemo(() => (atrasoId !== null ? draws.find(d => d.id === atrasoId) : null), [atrasoId, draws]);
  const clearJogo = useCallback(() => setJogoAtivo(null), []);

  /* ── Sincronização incremental com o Supabase ── */
  const emAndamento = useRef(null); // pedidos simultâneos esperam o mesmo sync
  const sincronizar = useCallback(({ avisarNovos = true } = {}) => {
    if (!emAndamento.current) emAndamento.current = executarSync(avisarNovos).finally(() => { emAndamento.current = null; });
    return emAndamento.current;
  }, []);
  async function executarSync(avisarNovos) {
    try {
      const res = await sincronizarSorteios(cfg, sincronia.current);
      if (!res) { setStorage(STORAGE_OFF); return; }
      setStorage(storageOk(fmtVersao(res.versao)));
      if (!res.mudou) return;
      const antes = drawsRef.current.length;
      sincronia.current = res;
      setDraws(prepareDraws(res.draws));
      const novos = res.draws.length - antes;
      if (avisarNovos && antes > 0 && novos > 0) showToast(`🎱 ${novos} concurso(s) novo(s) carregado(s)`);
    } catch (e) {
      console.error('Sincronização:', e);
      setStorage(STORAGE_OFF);
    } finally {
      setCarregado(true);
    }
  }

  /* Carga inicial: a tela de abertura só sai quando dados e telas estão prontos */
  useEffect(() => {
    inicializarPush();
    const dados = Promise.all([
      sincronizar({ avisarNovos: true }),
      fetchJogos(cfg).then(js => js && setJogos(js)),
    ]);
    const telas = Promise.all([
      import('./pages/AnaliseGeralPage.jsx'),
      import('./modals/AtrasoModal.jsx'),
      import('./modals/JogoModal.jsx'),
      import('./modals/SorteioModal.jsx'),
      import('./modals/SugestoesModal.jsx'),
    ]).catch(() => {});
    const limite = new Promise(r => setTimeout(r, 10000)); // sem internet: libera após 10 s
    Promise.race([Promise.all([dados, telas]), limite]).then(() => {
      requestAnimationFrame(() => fecharSplash()); // depois do próximo desenho da tela
      // Veio de uma notificação de 0 ou 20 acertos: comemora!
      const url = new URL(location.href);
      if (url.searchParams.has('jackpot')) {
        url.searchParams.delete('jackpot');
        history.replaceState(null, '', url);
        setTimeout(() => import('./lib/celebracao.js').then(m => m.celebrarJackpot()), 1000);
        showToast('🏆 Parabéns! Prêmio máximo!');
      }
      if (!sincronia.current?.draws?.length) showToast('⚠️ Nenhum sorteio encontrado no Supabase.');
    });
  }, [sincronizar]);

  /* Atualização automática: a cada 5 min e ao voltar para o app */
  useEffect(() => {

    const conferir = () => { if (document.visibilityState === 'visible') sincronizar(); };
    const timer = setInterval(conferir, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', conferir);
    window.addEventListener('focus', conferir);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', conferir);
      window.removeEventListener('focus', conferir);
    };
  }, [sincronizar]);

  useEffect(() => { gravarCacheJogos(cfg, jogos); }, [cfg, jogos]);

  /* ── Esc fecha modais ── */
  useEffect(() => {
    const onKey = e => {
      if (e.key !== 'Escape') return;
      if (confirm) { setConfirm(null); return; }
      setAtrasoId(null);
      setJogoModal(null);
      setSorteioModal(null);
      setSugestoesAbertas(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [confirm]);

  const navigate = useCallback(id => {
    setPage(id);
    onPagina(id);
    setVisitadas(v => (v.has(id) ? v : new Set(v).add(id)));
    setSidebarOpen(false);
  }, [onPagina]);

  /* ── Gravação otimista: a tela muda na hora; se o servidor falhar, desfaz ── */
  const salvarSorteios = async ({ lista, gravar = [], excluir = [], msg }) => {
    const anterior = drawsRef.current;
    setDraws(prepareDraws(lista));
    showToast('🔄 Salvando…');
    let ok = gravar.length ? await upsertSorteios(cfg, gravar) : true;
    for (const id of excluir) ok = ok && (await deleteSorteio(cfg, id));
    if (!ok) {
      setDraws(anterior);
      showToast('⚠️ Erro ao salvar no Supabase. Alteração desfeita.');
      return false;
    }
    // O app já conhece o novo estado: a sincronização só baixa o que for diferente
    const plano = prepareDraws(lista).map(({ _numSet, ...d }) => d);
    sincronia.current = { versao: sincronia.current?.versao ?? null, total: plano.length, draws: plano };
    gravarCacheSorteios(cfg, sincronia.current);
    showToast(msg);
    sincronizar({ avisarNovos: false });
    return true;
  };

  /* ── Sorteio: excluir / adicionar / editar ── */
  const deleteDraw = draw => {
    const label = pad4(draw.id);
    setConfirm({
      title: 'Excluir sorteio',
      msg: (
        <>
          Tem certeza que deseja <b>excluir</b> o concurso <b>{label}</b>?<br />
          <span style={{ color: 'var(--muted)', fontSize: '.82rem' }}>Esta ação não pode ser desfeita.</span>
        </>
      ),
      okLabel: 'Excluir',
      danger: true,
      onOk: () => {
        setAtrasoId(null);
        salvarSorteios({
          lista: drawsRef.current.filter(x => x.id !== draw.id),
          excluir: [draw.id],
          msg: `✓ Concurso ${label} excluído.`,
        });
      },
    });
  };

  const saveSorteio = ({ id, nums, data, editando }) => {
    const label = pad4(id);
    setConfirm({
      title: editando ? 'Salvar alterações' : 'Adicionar sorteio',
      msg: editando
        ? <>Salvar as alterações do concurso <b>{label}</b>?</>
        : <>Adicionar o concurso <b>{label}</b> com os {cfg.sorteados} números selecionados?</>,
      okLabel: 'Salvar',
      onOk: () => {
        const novo = { id, nums, data };
        const atuais = drawsRef.current;
        setSorteioModal(null);
        salvarSorteios({
          lista: editando ? atuais.map(d => (d.id === id ? novo : d)) : [...atuais, novo],
          gravar: [novo],
          msg: editando ? `✓ Concurso ${label} atualizado!` : `✓ Concurso ${label} adicionado!`,
        });
      },
    });
  };

  /* ── Jogos (também otimista) ── */
  const saveJogoHandler = async ({ nome, selected, modo }) => {
    const editing = jogoModal?.jogo;
    const nums = [...selected].sort((a, b) => a - b);
    const hoje = new Date().toLocaleDateString('pt-BR');
    const paraSalvar = [];
    let next;

    if (editing) {
      const atualizado = { ...editing, nome, nums };
      next = jogos.map(j => (j.id === editing.id ? atualizado : j));
      paraSalvar.push(atualizado);
    } else {
      const novo = { id: Date.now(), nome, nums, criadoEm: hoje };
      next = [...jogos, novo];
      paraSalvar.push(novo);
    }
    if (modo === 'espelho') {
      const espelho = { id: Date.now() + 1, nome: `${nome} (Espelho)`, nums: cfg.numeros.filter(n => !selected.has(n)), criadoEm: hoje };
      next = [...next, espelho];
      paraSalvar.push(espelho);
    }

    setJogos(next);
    setJogoModal(null);

    const resultados = await Promise.all(paraSalvar.map(j => saveJogo(cfg, j)));
    const acao = editing ? 'atualizado' : 'salvo';
    const extra = modo === 'espelho' ? ' + espelho' : '';
    showToast(resultados.every(Boolean) ? `✓ Jogo ${acao}${extra} no Supabase!` : `⚠️ Jogo ${acao}${extra} só neste aparelho`);
  };

  const excluirJogo = jogo => {
    setConfirm({
      title: 'Excluir jogo',
      msg: (
        <>
          Tem certeza que deseja <b>excluir</b> o jogo <b>{jogo.nome || 'Sem nome'}</b>?<br />
          <span style={{ color: 'var(--muted)', fontSize: '.82rem' }}>Esta ação não pode ser desfeita.</span>
        </>
      ),
      okLabel: 'Excluir',
      danger: true,
      onOk: async () => {
        setJogos(js => js.filter(j => j.id !== jogo.id));
        const ok = await removeJogo(cfg, jogo.id);
        showToast(ok ? '✓ Jogo excluído.' : '⚠️ Jogo excluído só neste aparelho.');
      },
    });
  };

  /* Jogos escolhidos na janela de sugestões (vários de uma vez) */
  const salvarSugestoes = async (lista, { fechar = true } = {}) => {
    const hoje = new Date().toLocaleDateString('pt-BR');
    const inicio = Date.now();
    const novos = lista.map((s, i) => ({ id: inicio + i, nome: s.nome, nums: s.nums, criadoEm: hoje }));
    setJogos(js => [...js, ...novos]);
    if (fechar) setSugestoesAbertas(false);
    const res = await Promise.all(novos.map(j => saveJogo(cfg, j)));
    showToast(res.every(Boolean) ? `✓ ${novos.length} jogo(s) salvo(s) em Meus Jogos!` : '⚠️ Alguns jogos ficaram só neste aparelho');
  };

  const usarJogo = jogo => {
    navigate('sorteios');
    setJogoAtivo(jogo);
    const recente = draws[draws.length - 1];
    if (recente) {
      const set = new Set(jogo.nums);
      const acertos = recente.nums.filter(n => set.has(n)).length;
      if (cfg.premios[acertos]?.especial) {
        setTimeout(() => import('./lib/celebracao.js').then(m => m.celebrarJackpot()), 300);
      }
    }
    showToast(`✓ Jogo "${jogo.nome}" aplicado nos sorteios`);
  };

  /* Funções estáveis para as telas memorizadas */
  const onAddSorteio = useStable(() => setSorteioModal({ draw: null }));
  const onNovoJogo = useStable(() => setJogoModal({ jogo: null }));
  const onEditarJogo = useStable(jogo => setJogoModal({ jogo }));
  const onAbrirSugestoes = useStable(() => setSugestoesAbertas(true));
  const onExcluirJogo = useStable(excluirJogo);
  const onUsarJogo = useStable(usarJogo);

  /* ── Topbar ── */
  const titulo = PAGES.find(p => p.id === page).label;
  const sub = {
    sorteios: draws.length ? `${draws.length.toLocaleString('pt-BR')} concursos carregados` : carregado ? 'Nenhum concurso' : 'Carregando concursos…',
    jogos: `${jogos.length} jogo(s) cadastrado(s)`,
    'analise-geral': `Classificação dos ${cfg.numeros.length} números da ${cfg.nome} (${cfg.intervalo})`,
  }[page];

  return (
    <>
      <Sidebar
        page={page} onNavigate={navigate} storage={storage}
        open={sidebarOpen} onClose={() => setSidebarOpen(false)}
      />

      <div className="main">
        <Topbar title={titulo} sub={sub} onToggleMenu={() => setSidebarOpen(o => !o)}>
          <BotaoLoteria onClick={onTrocarLoteria} />
          <InstalarApp />
          <Sininho draws={draws} onOpenDraw={setAtrasoId} />
        </Topbar>

        <SorteiosPage
          active={page === 'sorteios'}
          draws={draws}
          carregado={carregado}
          jogoAtivo={jogoAtivo}
          onClearJogo={clearJogo}
          onOpenDraw={setAtrasoId}
          onAddSorteio={onAddSorteio}
        />
        <JogosPage
          active={page === 'jogos'}
          jogos={jogos}
          onNovo={onNovoJogo}
          onSugestoes={onAbrirSugestoes}
          onEditar={onEditarJogo}
          onExcluir={onExcluirJogo}
          onUsar={onUsarJogo}
        />
        {/* Análise só é montada depois da primeira visita (e mantida depois) */}
        {visitadas.has('analise-geral') && (
          <Suspense fallback={null}>
            <AnaliseGeralPage active={page === 'analise-geral'} draws={draws} onAbrirSugestoes={onAbrirSugestoes} />
          </Suspense>
        )}
      </div>

      <Suspense fallback={null}>
        {atrasoDraw && (
          <AtrasoModal
            key={atrasoDraw.id}
            draw={atrasoDraw}
            index={index}
            onClose={() => setAtrasoId(null)}
            onEdit={() => { setAtrasoId(null); setSorteioModal({ draw: atrasoDraw }); }}
            onDelete={() => deleteDraw(atrasoDraw)}
          />
        )}

        {jogoModal && (
          <JogoModal
            key={`jogo-${jogoModal.jogo?.id ?? jogoModal.inicial?.nums.join(',') ?? 'novo'}`}
            jogo={jogoModal.jogo}
            inicial={jogoModal.inicial}
            onClose={() => setJogoModal(null)}
            onSave={saveJogoHandler}
          />
        )}

        {sugestoesAbertas && (
          <SugestoesModal draws={draws} onClose={() => setSugestoesAbertas(false)} onSalvar={salvarSugestoes} />
        )}

        {sorteioModal && (
          <SorteioModal
            key={`sorteio-${sorteioModal.draw?.id ?? 'novo'}`}
            draw={sorteioModal.draw}
            existingIds={existingIds}
            onClose={() => setSorteioModal(null)}
            onSave={saveSorteio}
          />
        )}
      </Suspense>

      <BottomNav page={page} onNavigate={navigate} onTrocarLoteria={onTrocarLoteria} />

      {confirm && <ConfirmModal confirm={confirm} onClose={() => setConfirm(null)} />}

      <Toast />
    </>
  );
}
