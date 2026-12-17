import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Sidebar, { PAGES } from './components/Sidebar.jsx';
import Topbar from './components/Topbar.jsx';
import Toast from './components/Toast.jsx';
import Sininho from './components/Sininho.jsx';
import ConfirmModal from './components/ConfirmModal.jsx';
import SorteiosPage from './pages/SorteiosPage.jsx';
import JogosPage from './pages/JogosPage.jsx';
import AnaliseGeralPage from './pages/AnaliseGeralPage.jsx';
import AtrasoModal from './modals/AtrasoModal.jsx';
import JogoModal from './modals/JogoModal.jsx';
import SorteioModal from './modals/SorteioModal.jsx';
import { ALL_NUMS, createDrawIndex, pad4, parseDraws, prepareDraws, serializeDraws } from './lib/draws.js';
import { fetchJogos, fetchResultados, fetchResultadosData, removeJogo, saveJogo, saveResultados } from './lib/supabase.js';
import { showToast } from './lib/toast.js';
import { celebrarJackpot } from './lib/celebracao.js';

const agora = () => new Date().toLocaleString('pt-BR');
const storageOk = quando => ({ online: true, text: `Supabase · ${quando || ''}` });
const STORAGE_OFF = { online: false, text: 'Supabase indisponível' };

export default function App() {
  /* ── Estado ── */
  const [page, setPage] = useState('sorteios');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [draws, setDraws] = useState([]);            // sempre ordenados por concurso
  const [jogos, setJogos] = useState([]);
  const [storage, setStorage] = useState({ online: false, text: 'Sem dados salvos' });
  const [jogoAtivo, setJogoAtivo] = useState(null);  // jogo comparado na tela Sorteios
  const [atrasoId, setAtrasoId] = useState(null);
  const [jogoModal, setJogoModal] = useState(null);  // { jogo } — jogo null = novo
  const [sorteioModal, setSorteioModal] = useState(null); // { draw } — draw null = novo
  const [confirm, setConfirm] = useState(null);
  const atualizadoEm = useRef(null); // data da versão dos resultados que está na tela
  const qtdNaTela = useRef(0);
  qtdNaTela.current = draws.length;

  const index = useMemo(() => createDrawIndex(draws), [draws]);
  const atrasoDraw = atrasoId !== null ? draws.find(d => d.id === atrasoId) : null;
  const existingIds = useMemo(() => new Set(draws.map(d => d.id)), [draws]);
  const clearJogo = useCallback(() => setJogoAtivo(null), []);

  /* ── Carga inicial do Supabase ── */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const js = await fetchJogos();
      if (cancelled) return;
      setJogos(js);

      showToast('🔄 Carregando dados do Supabase...');
      const sb = await fetchResultados();
      if (cancelled) return;
      if (sb && sb.length && sb[0].conteudo) {
        atualizadoEm.current = sb[0].atualizado_em;
        setStorage(storageOk(new Date(sb[0].atualizado_em).toLocaleString('pt-BR')));
        setDraws(prepareDraws(parseDraws(sb[0].conteudo)));
        showToast('✓ Dados carregados do Supabase');
      } else {
        setStorage(STORAGE_OFF);
        showToast('⚠️ Nenhum dado encontrado no Supabase. Carregue o arquivo .txt.');
      }
    })();
    return () => { cancelled = true; };
  }, []);

  /* ── Atualização automática: a cada 5 min e ao voltar para o app ── */
  useEffect(() => {
    let rodando = false;
    const conferir = async () => {
      if (rodando || document.visibilityState !== 'visible') return;
      rodando = true;
      try {
        const meta = await fetchResultadosData();
        const nova = meta?.[0]?.atualizado_em;
        if (!nova || nova === atualizadoEm.current) return;
        const sb = await fetchResultados();
        if (!sb?.[0]?.conteudo) return;
        const lista = prepareDraws(parseDraws(sb[0].conteudo));
        atualizadoEm.current = sb[0].atualizado_em;
        setStorage(storageOk(new Date(sb[0].atualizado_em).toLocaleString('pt-BR')));
        const novos = lista.length - qtdNaTela.current;
        setDraws(lista);
        if (novos > 0) showToast(`🎱 ${novos} concurso(s) novo(s) carregado(s)`);
      } finally {
        rodando = false;
      }
    };
    const timer = setInterval(conferir, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', conferir);
    window.addEventListener('focus', conferir);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', conferir);
      window.removeEventListener('focus', conferir);
    };
  }, []);

  /* ── Esc fecha modais ── */
  useEffect(() => {
    const onKey = e => {
      if (e.key !== 'Escape') return;
      if (confirm) { setConfirm(null); return; }
      setAtrasoId(null);
      setJogoModal(null);
      setSorteioModal(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [confirm]);

  const navigate = id => { setPage(id); setSidebarOpen(false); };

  /* ── Arquivo .txt: primeiro carregamento ── */
  const loadFile = async file => {
    const text = await file.text();
    const parsed = parseDraws(text);
    if (!parsed.length) { alert('Nenhum resultado encontrado.'); return; }
    setDraws(prepareDraws(parsed));

    showToast('🔄 Salvando no Supabase...');
    const ok = await saveResultados(text);
    setStorage(ok ? storageOk(agora()) : STORAGE_OFF);
    showToast(ok ? '✓ Dados salvos no Supabase!' : '⚠️ Erro ao salvar no Supabase.');
  };

  /* ── Arquivo .txt: atualizar (merge só dos concursos novos) ── */
  const updateFile = async file => {
    showToast('🔄 Verificando sorteios existentes no Supabase...');
    const novos = parseDraws(await file.text());
    if (!novos.length) { showToast('⚠️ Nenhum sorteio válido no arquivo.'); return; }

    const sb = await fetchResultados();
    if (!sb || !sb.length) { showToast('⚠️ Supabase indisponível. Tente novamente.'); return; }

    const existentes = parseDraws(sb[0].conteudo);
    const ids = new Set(existentes.map(d => d.id));
    const soNovos = novos.filter(d => !ids.has(d.id));
    if (!soNovos.length) { showToast('✓ Nenhum sorteio novo — Supabase já está atualizado!'); return; }

    const merge = [...existentes, ...soNovos].sort((a, b) => a.id - b.id);
    const ok = await saveResultados(serializeDraws(merge));
    if (!ok) { showToast('⚠️ Erro ao salvar no Supabase.'); return; }

    setDraws(prepareDraws(merge));
    setStorage(storageOk(agora()));
    showToast(`✓ ${soNovos.length} sorteio(s) novo(s) — total: ${merge.length} — Supabase atualizado!`);
  };

  /* ── Salva a lista completa de sorteios e atualiza o estado ── */
  const persistDraws = async (list, successMsg) => {
    const sorted = [...list].sort((a, b) => a.id - b.id);
    showToast('🔄 Salvando no Supabase...');
    const ok = await saveResultados(serializeDraws(sorted));
    if (!ok) { showToast('⚠️ Erro ao salvar no Supabase.'); return false; }
    setDraws(prepareDraws(sorted));
    setStorage(storageOk(agora()));
    if (successMsg) showToast(successMsg);
    return true;
  };

  /* ── Sorteio: editar / excluir / adicionar ── */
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
      onOk: async () => {
        const ok = await persistDraws(draws.filter(x => x.id !== draw.id), `✓ Concurso ${label} excluído.`);
        if (ok) setAtrasoId(null);
      },
    });
  };

  const saveSorteio = ({ id, nums, data, editando }) => {
    const label = pad4(id);
    setConfirm({
      title: editando ? 'Salvar alterações' : 'Adicionar sorteio',
      msg: editando
        ? <>Salvar as alterações do concurso <b>{label}</b>?</>
        : <>Adicionar o concurso <b>{label}</b> com os 20 números selecionados?</>,
      okLabel: 'Salvar',
      onOk: async () => {
        const list = editando
          ? draws.map(d => (d.id === id ? { id, nums, data } : d))
          : [...draws, { id, nums, data }];
        const ok = await persistDraws(list, editando ? `✓ Concurso ${label} atualizado!` : `✓ Concurso ${label} adicionado!`);
        if (ok) setSorteioModal(null);
      },
    });
  };

  /* ── Jogos ── */
  const saveJogoHandler = async ({ nome, selected, modo }) => {
    const editing = jogoModal?.jogo;
    const nums = [...selected].sort((a, b) => a - b);
    const hoje = new Date().toLocaleDateString('pt-BR');
    const espelhoNums = ALL_NUMS.filter(n => !selected.has(n));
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
      const espelho = { id: Date.now() + 1, nome: `${nome} (Espelho)`, nums: espelhoNums, criadoEm: hoje };
      next = [...next, espelho];
      paraSalvar.push(espelho);
    }

    setJogos(next);
    setJogoModal(null);

    const resultados = await Promise.all(paraSalvar.map(saveJogo));
    const acao = editing ? 'atualizado' : 'salvo';
    const extra = modo === 'espelho' ? ' + espelho' : '';
    showToast(resultados.every(Boolean) ? `✓ Jogo ${acao}${extra} no Supabase!` : `✓ Jogo ${acao}${extra} (local)`);
  };

  const excluirJogo = async jogo => {
    if (!window.confirm('Excluir este jogo?')) return;
    setJogos(js => js.filter(j => j.id !== jogo.id));
    const ok = await removeJogo(jogo.id);
    showToast(ok ? 'Jogo excluído do Supabase.' : 'Jogo excluído localmente.');
  };

  const usarJogo = jogo => {
    navigate('sorteios');
    setJogoAtivo(jogo);
    const recente = draws[draws.length - 1];
    if (recente) {
      const set = new Set(jogo.nums);
      const acertos = recente.nums.filter(n => set.has(n)).length;
      if (acertos === 0 || acertos === 20) setTimeout(celebrarJackpot, 300);
    }
    showToast(`✓ Jogo "${jogo.nome}" aplicado nos sorteios`);
  };

  /* ── Topbar ── */
  const titulo = PAGES.find(p => p.id === page).label;
  const sub = {
    sorteios: draws.length ? `${draws.length.toLocaleString('pt-BR')} concursos carregados` : 'Carregue o arquivo de resultados',
    jogos: `${jogos.length} jogo(s) cadastrado(s)`,
    'analise-geral': 'Classificação dos 100 números da Lotomania (00–99)',
  }[page];

  return (
    <>
      <Sidebar
        page={page} onNavigate={navigate} storage={storage}
        open={sidebarOpen} onClose={() => setSidebarOpen(false)}
      />

      <div className="main">
        <Topbar title={titulo} sub={sub} onToggleMenu={() => setSidebarOpen(o => !o)}>
          <Sininho draws={draws} onOpenDraw={setAtrasoId} />
        </Topbar>

        <SorteiosPage
          active={page === 'sorteios'}
          draws={draws}
          jogoAtivo={jogoAtivo}
          onClearJogo={clearJogo}
          onOpenDraw={setAtrasoId}
          onAddSorteio={() => setSorteioModal({ draw: null })}
          onLoadFile={loadFile}
          onUpdateFile={updateFile}
        />
        <JogosPage
          active={page === 'jogos'}
          jogos={jogos}
          onNovo={() => setJogoModal({ jogo: null })}
          onEditar={jogo => setJogoModal({ jogo })}
          onExcluir={excluirJogo}
          onUsar={usarJogo}
        />
        <AnaliseGeralPage active={page === 'analise-geral'} draws={draws} />
      </div>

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
          key={jogoModal.jogo?.id ?? 'novo'}
          jogo={jogoModal.jogo}
          onClose={() => setJogoModal(null)}
          onSave={saveJogoHandler}
        />
      )}

      {sorteioModal && (
        <SorteioModal
          key={sorteioModal.draw?.id ?? 'novo'}
          draw={sorteioModal.draw}
          existingIds={existingIds}
          onClose={() => setSorteioModal(null)}
          onSave={saveSorteio}
        />
      )}

      {confirm && <ConfirmModal confirm={confirm} onClose={() => setConfirm(null)} />}

      <Toast />
    </>
  );
}
