import { useEffect, useMemo, useRef, useState } from 'react';
import DrawCard from '../components/DrawCard.jsx';
import Pagination from '../components/Pagination.jsx';
import { computeStats, filterDraws, pad4 } from '../lib/draws.js';
import { LEGENDA_PREMIOS, PREMIO_BG, PREMIO_COR, PREMIO_MSG } from '../lib/constants.js';

function DropZone({ onFile }) {
  const [dragOver, setDragOver] = useState(false);
  return (
    <div
      className={`drop-zone${dragOver ? ' drag-over' : ''}`}
      onDragOver={e => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={e => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0]);
      }}
    >
      <input type="file" accept=".txt" onChange={e => e.target.files[0] && onFile(e.target.files[0])} />
      <div className="drop-icon">📂</div>
      <strong>Selecione o arquivo de resultados</strong>
      <p>Arraste ou clique para escolher o .txt</p>
    </div>
  );
}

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
  // Banner de parabéns conforme os acertos no sorteio mais recente
  const recente = draws[draws.length - 1];
  const acertos = recente ? recente.nums.filter(n => jogoSet.has(n)).length : -1;
  const msg = recente && PREMIO_MSG[acertos];
  const dourado = acertos === 0 || acertos === 20;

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
            fontWeight: 700, lineHeight: 1.5, letterSpacing: '.01em', background: PREMIO_BG[acertos],
            border: `1.5px solid ${PREMIO_COR[acertos]}`, color: dourado ? '#7a6000' : PREMIO_COR[acertos],
          }}
        >
          {msg(pad4(recente.id))}
        </div>
      )}
      <span style={{ color: 'var(--muted)', fontWeight: 600, flexShrink: 0 }}>Premiação:</span>
      {LEGENDA_PREMIOS.map(p => (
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
        <span style={{ color: '#bbb' }}>1–14 sem prêmio</span>
      </span>
    </div>
  );
}

export default function SorteiosPage({
  active, draws, jogoAtivo, onClearJogo, onOpenDraw, onAddSorteio, onLoadFile, onUpdateFile,
}) {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');          // busca com debounce
  const [order, setOrder] = useState('desc');
  const [perPageRaw, setPerPageRaw] = useState('30');
  const [page, setPage] = useState(1);
  const pageRef = useRef(null);

  // Debounce do campo de busca
  useEffect(() => {
    const t = setTimeout(() => setQuery(search), 180);
    return () => clearTimeout(t);
  }, [search]);

  const perPage = Math.max(10, parseInt(perPageRaw) || 30);
  const filtered = useMemo(() => filterDraws(draws, query, order), [draws, query, order]);
  const stats = useMemo(() => computeStats(draws), [draws]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const current = Math.min(page, totalPages);
  const slice = filtered.slice((current - 1) * perPage, current * perPage);

  // Mudou filtro/ordem/dados: volta à página 1 e sai do modo "comparar jogo"
  useEffect(() => {
    setPage(1);
    onClearJogo();
  }, [draws, query, order, perPage, onClearJogo]);

  const goPage = n => {
    if (n < 1 || n > totalPages) return;
    setPage(n);
    pageRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const jogoSet = jogoAtivo ? new Set(jogoAtivo.nums) : null;
  const hasData = draws.length > 0;

  return (
    <div ref={pageRef} className={`page${active ? ' active' : ''}`}>
      {!hasData && <DropZone onFile={onLoadFile} />}

      {hasData && stats && <StatsBar stats={stats} />}

      {hasData && (
        <div className="controls" style={{ display: 'flex' }}>
          <input type="text" placeholder="Buscar concurso ou número…" value={search} onChange={e => setSearch(e.target.value)} />
          <select value={order} onChange={e => setOrder(e.target.value)}>
            <option value="desc">Mais recentes primeiro</option>
            <option value="asc">Mais antigos primeiro</option>
          </select>
          <input
            type="number" value={perPageRaw} min="10" max="200" step="10" title="Por página"
            onChange={e => setPerPageRaw(e.target.value)}
          />
          <button className="btn btn-ghost" onClick={onAddSorteio} title="Adicionar sorteio manualmente">＋ Sorteio</button>
          <label className="btn btn-ghost" style={{ cursor: 'pointer', position: 'relative', overflow: 'hidden' }} title="Substituir pelo arquivo atualizado">
            🔄 Atualizar
            <input
              type="file" accept=".txt"
              onChange={e => { const f = e.target.files[0]; e.target.value = ''; if (f) onUpdateFile(f); }}
              style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer', width: '100%', height: '100%' }}
            />
          </label>
        </div>
      )}

      {jogoSet && <LegendaPremiacao draws={draws} jogoSet={jogoSet} />}

      <div className="results-container">
        {slice.length
          ? slice.map(d => <DrawCard key={d.id} draw={d} jogoSet={jogoSet} onOpen={onOpenDraw} />)
          : hasData && <div className="empty-msg">Nenhum sorteio encontrado.</div>}
      </div>
      <Pagination page={current} totalPages={totalPages} totalItems={filtered.length} onChange={goPage} />
    </div>
  );
}
