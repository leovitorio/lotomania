import { memo, useEffect, useMemo, useRef, useState } from 'react';
import DrawCard from '../components/DrawCard.jsx';
import { computeStats, filterDraws, pad4 } from '../lib/draws.js';
import { useLoteria } from '../lib/loteriaContext.js';

function StatsBar({ stats }) {
  return (
    <div className="stats-bar" style={{ display: 'flex' }}>
      <div className="stat-pill">Sorteios: <b>{stats.total.toLocaleString('pt-BR')}</b></div>
      <div className="stat-pill">Concurso <b>{stats.min}</b> ao <b>{stats.max}</b></div>
      <div className="stat-pill">Mais frequente: <b>{stats.hot}</b></div>
      <div className="stat-pill">Menos frequente: <b>{stats.cold}</b></div>
    </div>
  );
}

function LegendaPremiacao({ draws, jogoSet }) {
  const cfg = useLoteria();
  // Banner de parabéns conforme os acertos no sorteio mais recente
  const recente = draws[draws.length - 1];
  const acertos = recente ? recente.nums.filter(n => jogoSet.has(n)).length : -1;
  const premio = recente && cfg.premios[acertos];
  const msg = premio?.msg;
  const dourado = !!premio?.especial;

  return (
    <div
      style={{
        display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 14,
        padding: '10px 14px', background: '#fff', border: '1px solid var(--border)',
        borderRadius: 'var(--radius)', fontSize: '.74rem',
      }}
    >
      {msg && (
        <div
          style={{
            width: '100%', marginBottom: 8, padding: '14px 18px', borderRadius: 10, fontSize: '.95rem',
            fontWeight: 700, lineHeight: 1.5, letterSpacing: '.01em', background: premio?.bg,
            border: `1.5px solid ${premio?.cor}`, color: dourado ? '#7a6000' : premio?.cor,
          }}
        >
          {msg(pad4(recente.id))}
        </div>
      )}
      <span style={{ color: 'var(--muted)', fontWeight: 600, flexShrink: 0 }}>Premiação:</span>
      {cfg.legenda.map(p => (
        <span key={p.num} style={{ display: 'contents' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 12, height: 12, borderRadius: '50%', background: p.cor, display: 'inline-block', flexShrink: 0 }} />
            <span style={{ color: '#999' }}>{p.num}</span>
            <b style={{ color: p.labelCor || p.cor }}>{p.label}</b>
          </span>
          <span style={{ color: 'var(--muted2)' }}>·</span>
        </span>
      ))}
      <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#e0e0e0', display: 'inline-block', flexShrink: 0 }} />
        <span style={{ color: '#bbb' }}>{cfg.especiais.includes(0) ? 1 : 0}–{cfg.premioMinimo - 1} sem prêmio</span>
      </span>
    </div>
  );
}

const LOTE = 30; // cards carregados por vez no scroll infinito

function SorteiosPage({
  active, draws, carregado, jogoAtivo, onClearJogo, onOpenDraw, onAddSorteio,
}) {
  const cfg = useLoteria();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');          // busca com debounce
  const [order, setOrder] = useState('desc');
  const [visiveis, setVisiveis] = useState(LOTE);
  const pageRef = useRef(null);
  const sentinelaRef = useRef(null);

  // Debounce do campo de busca
  useEffect(() => {
    const t = setTimeout(() => setQuery(search), 180);
    return () => clearTimeout(t);
  }, [search]);

  const filtered = useMemo(() => filterDraws(draws, query, order), [draws, query, order]);
  const stats = useMemo(() => computeStats(draws, cfg), [draws, cfg]);
  const slice = filtered.slice(0, visiveis);
  const temMais = visiveis < filtered.length;

  // Mudou a busca/ordem: volta ao topo com o primeiro lote e sai do modo "comparar jogo"
  useEffect(() => {
    setVisiveis(LOTE);
    pageRef.current?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
    onClearJogo();
  }, [query, order, onClearJogo]);

  // Scroll infinito: ao chegar perto do fim da lista, carrega o próximo lote
  useEffect(() => {
    const alvo = sentinelaRef.current;
    if (!alvo || !temMais || !active) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) setVisiveis(v => v + LOTE); },
      { rootMargin: '600px 0px' }
    );
    obs.observe(alvo);
    return () => obs.disconnect();
  }, [temMais, active, slice.length]);

  const jogoSet = useMemo(() => (jogoAtivo ? new Set(jogoAtivo.nums) : null), [jogoAtivo]);
  const hasData = draws.length > 0;

  return (
    <div ref={pageRef} className={`page${active ? ' active' : ''}`}>
      {!hasData && (carregado
        ? <div className="empty-msg">Nenhum sorteio ainda. Os resultados são buscados automaticamente após cada sorteio.</div>
        : <div className="carregando-lista"><span className="carregando-roda" />Carregando os concursos da {cfg.nome}…</div>)}

      {hasData && stats && <StatsBar stats={stats} />}

      {hasData && (
        <div className="controls" style={{ display: 'flex' }}>
          <input type="text" placeholder="Buscar concurso ou número…" value={search} onChange={e => setSearch(e.target.value)} />
          <select value={order} onChange={e => setOrder(e.target.value)}>
            <option value="desc">Mais recentes primeiro</option>
            <option value="asc">Mais antigos primeiro</option>
          </select>
          <button className="btn btn-ghost" onClick={onAddSorteio} title="Adicionar sorteio manualmente">＋ Sorteio</button>
        </div>
      )}

      {jogoSet && <LegendaPremiacao draws={draws} jogoSet={jogoSet} />}

      <div className="results-container">
        {slice.length
          ? slice.map(d => <DrawCard key={d.id} draw={d} jogoSet={jogoSet} onOpen={onOpenDraw} />)
          : hasData && <div className="empty-msg">Nenhum sorteio encontrado.</div>}
      </div>
      {hasData && filtered.length > 0 && (
        <div ref={sentinelaRef} className="lista-fim">
          {temMais ? 'Carregando mais…' : `${filtered.length.toLocaleString('pt-BR')} sorteio(s) — fim da lista`}
        </div>
      )}
    </div>
  );
}

export default memo(SorteiosPage);
