import { useState } from 'react';
import Modal from '../components/Modal.jsx';
import ClassificacaoBloco from '../components/ClassificacaoBloco.jsx';
import { delayColor, pad2, pad4 } from '../lib/draws.js';
import { useLoteria } from '../lib/loteriaContext.js';
import { GRUPOS } from '../lib/constants.js';

const tabs = cfg => [
  { id: 'grade', label: 'Grade de Atraso' },
  { id: 'ranking', label: `Ranking Top ${cfg.sorteados}` },
  { id: 'ranking-full', label: 'Ranking Completo' },
  { id: 'analise', label: 'Análise' },
];

/* ── Aba: Grade de atraso ── */
function GradeTab({ draw, delay, maxDelay }) {
  const cfg = useLoteria();
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
        <span style={{ fontSize: '.68rem', color: 'var(--muted)', whiteSpace: 'nowrap', flexShrink: 0 }}>Sorteados:</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
          {draw.nums.map(n => <div key={n} className="modal-ball sorteado">{pad2(n)}</div>)}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 8, flexWrap: 'wrap' }}>
        <span style={{ fontSize: '.65rem', color: 'var(--muted)', flexShrink: 0 }}>Atraso:</span>
        {[0, 0.25, 0.5, 0.75, 1].map(t => {
          const c = delayColor(Math.round(t * maxDelay), maxDelay);
          const label = t === 0 ? 'Recente' : t === 1 ? 'Atrasado' : '';
          return (
            <span key={t} style={{ display: 'contents' }}>
              <div className="legend-swatch" style={{ background: c.bg }} />
              {label && <span>{label}</span>}
            </span>
          );
        })}
        <span style={{ fontSize: '.65rem', color: 'var(--green)', marginLeft: 4, whiteSpace: 'nowrap' }}>■ borda verde = sorteado</span>
      </div>
      <div
        className={`delay-grid${cfg.colunas <= 5 ? ' grande' : ''}`}
        style={{
          gridTemplateColumns: `repeat(${cfg.colunas},1fr)`,
          gridTemplateRows: `repeat(${cfg.numeros.length / cfg.colunas},1fr)`,
        }}
      >
        {cfg.numeros.map(n => {
          const d = delay[n];
          const c = delayColor(d, maxDelay);
          const sorteado = draw._numSet.has(n);
          return (
            <div
              key={n}
              className={sorteado ? 'dg-cell foi-sorteado' : 'dg-cell'}
              style={{ background: c.bg, color: c.text }}
              title={`${pad2(n)} — ${d}c${sorteado ? ' — SORTEADO' : ''}`}
            >
              <div className="dg-num">{pad2(n)}</div>
              <div className="dg-delay">{d}c</div>
            </div>
          );
        })}
      </div>
    </>
  );
}

/* ── Aba: Ranking dos números sorteados ── */
function RankingTab({ draw, delay, maxDelay }) {
  const cfg = useLoteria();
  const ranked = [...draw.nums].sort((a, b) => delay[b] - delay[a]);
  const maxD = delay[ranked[0]] || 1;
  return (
    <>
      <p style={{ fontSize: '.78rem', color: 'var(--muted)', marginBottom: 12 }}>
        Os {cfg.sorteados} números sorteados no concurso <b style={{ color: 'var(--orange)' }}>{pad4(draw.id)}</b>, ordenados pelo atraso antes de sair.
      </p>
      <div className="ranking-list">
        {ranked.map((n, i) => {
          const d = delay[n];
          const c = delayColor(d, maxDelay);
          return (
            <div key={n} className="rank-row">
              <div className="rank-pos">{pad2(i + 1)}</div>
              <div className="rank-num" style={{ background: c.bg, color: c.text }}>{pad2(n)}</div>
              <div className="rank-bar-wrap">
                <div className="rank-bar" style={{ width: `${Math.round((d / maxD) * 100)}%`, background: c.bg }} />
              </div>
              <div className="rank-delay" style={{ color: c.bg }}>{d} concurso{d !== 1 ? 's' : ''}</div>
              <span className="rank-badge saiu">✓ Sorteado</span>
            </div>
          );
        })}
      </div>
    </>
  );
}

/* ── Aba: Ranking completo (atual + 2 anteriores) ── */
function RankingFullTab({ draw, index, selected, setSelected }) {
  const cfg = useLoteria();
  const idx = index.indexOf(draw);
  const prev1 = idx >= 1 ? index.sorted[idx - 1] : null;
  const prev2 = idx >= 2 ? index.sorted[idx - 2] : null;

  // Par de colunas por concurso: "Antes do sorteio" (atraso acumulado) e
  // "Com o sorteio" (os sorteados zeram o atraso)
  const parCols = (d, label) => {
    const dl = index.calcDelay(d);
    const after = dl.map((v, n) => (d._numSet.has(n) ? 0 : v));
    const sub = `${label} · ${pad4(d.id)}`;
    return [
      { arr: dl, numSet: d._numSet, titulo: 'Antes do sorteio', sub, select: false },
      { arr: after, numSet: d._numSet, titulo: 'Com o sorteio', sub, select: true },
    ];
  };

  const cols = [...parCols(draw, 'Atual')];
  if (prev1) cols.push(...parCols(prev1, 'Anterior −1'));
  if (prev2) cols.push(...parCols(prev2, 'Anterior −2'));

  // Escala de cor compartilhada entre todas as colunas
  let sharedMax = 1;
  cols.forEach(c => c.arr.forEach(v => { if (v > sharedMax) sharedMax = v; }));

  const toggle = n => setSelected(prev => {
    const next = new Set(prev);
    next.has(n) ? next.delete(n) : next.add(n);
    return next;
  });

  return (
    <>
      <p style={{ fontSize: '.78rem', color: 'var(--muted)', marginBottom: 6 }}>
        Todos os {cfg.numeros.length} números ({cfg.intervalo}) ordenados pelo atraso. Fundo <b style={{ color: 'var(--green)' }}>verde</b> = sorteado naquele concurso.
        Clique num número nas tabelas “com o sorteio” para <b style={{ color: 'var(--orange)' }}>marcá-lo em todas</b> e comparar a posição.
      </p>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 10, fontSize: '.66rem', color: 'var(--muted)', flexWrap: 'wrap' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span className="rank-status saiu" />Sorteado</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span className="rank-status nao-saiu" />Não saiu</span>
        {selected.size > 0 && (
          <button className="btn btn-ghost btn-sm" onClick={() => setSelected(new Set())}>
            ✕ Limpar seleção ({selected.size})
          </button>
        )}
      </div>
      <div className="rank-dual">
        {cols.map(c => {
          const ranked = [...cfg.numeros].sort((a, b) => c.arr[b] - c.arr[a]);
          return (
            <div key={`${c.sub}-${c.titulo}`} className="rank-col">
              <div className="rank-col-head"><b>{c.titulo}</b><span>{c.sub}</span></div>
              <div className="ranking-list">
                {ranked.map((n, i) => {
                  const d = c.arr[n];
                  const col = delayColor(d, sharedMax);
                  const cls = `rank-row rank-row-compact${c.numSet.has(n) ? ' saiu-bg' : ''}${c.select ? ' selectable' : ''}${selected.has(n) ? ' sel' : ''}`;
                  return (
                    <div key={n} className={cls} onClick={c.select ? () => toggle(n) : undefined}>
                      <div className="rank-pos">{pad2(i + 1)}</div>
                      <div className="rank-num" style={{ background: col.bg, color: col.text }}>{pad2(n)}</div>
                      <div className="rank-delay" style={{ color: col.bg }}>{d}c</div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

/* ── Aba: Análise (primos, Fibonacci…) ── */
function AnaliseTab({ draw }) {
  const cfg = useLoteria();
  const nums = [...draw.nums].sort((a, b) => a - b);
  return (
    <>
      <p style={{ fontSize: '.76rem', color: 'var(--muted)', marginBottom: 14 }}>
        Classificação dos {cfg.sorteados} números do concurso <b style={{ color: 'var(--orange)' }}>{pad4(draw.id)}</b>.
      </p>
      {GRUPOS.map(g => <ClassificacaoBloco key={g.titulo} grupo={g} nums={nums} variante="sorteio" />)}
    </>
  );
}

export default function AtrasoModal({ draw, index, onClose, onEdit, onDelete }) {
  const cfg = useLoteria();
  const [tab, setTab] = useState('grade');
  const [selected, setSelected] = useState(() => new Set()); // números marcados no Ranking Completo
  const delay = index.calcDelay(draw);
  const maxDelay = Math.max(...delay);
  const primeiro = index.indexOf(draw) === 0;

  return (
    <Modal onClose={onClose} className="modal-atraso">
      <div className="modal-header-bar">
        <h3>Concurso <span>{pad4(draw.id)}</span>{draw.data && <small style={{ fontWeight: 500, fontStyle: 'normal', opacity: 0.85, marginLeft: 10, fontSize: '.8rem' }}>{draw.data}</small>}</h3>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button className="modal-close-btn" onClick={onEdit} title="Editar concurso">✏️</button>
          <button className="modal-close-btn" onClick={onDelete} title="Excluir concurso">🗑️</button>
          <button className="modal-close-btn" onClick={onClose} title="Fechar">✕</button>
        </div>
      </div>
      <div style={{ fontSize: '.72rem', color: 'rgba(255,255,255,.75)', padding: '4px 20px 8px', background: 'var(--orange)', flexShrink: 0 }}>
        {primeiro
          ? 'Primeiro sorteio do histórico — sem dados anteriores.'
          : 'Sorteados: atraso antes de sair · Não sorteados: atraso incluindo este concurso'}
      </div>
      <div className="modal-atraso modal-tabs" style={{ height: 'auto', overflow: 'visible' }}>
        {tabs(cfg).map(t => (
          <button key={t.id} className={`modal-tab${tab === t.id ? ' active' : ''}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      <div className={`modal-body${tab === 'grade' ? ' no-scroll' : ''}`}>
        {tab === 'grade' && <GradeTab draw={draw} delay={delay} maxDelay={maxDelay} />}
        {tab === 'ranking' && <RankingTab draw={draw} delay={delay} maxDelay={maxDelay} />}
        {tab === 'ranking-full' && <RankingFullTab draw={draw} index={index} selected={selected} setSelected={setSelected} />}
        {tab === 'analise' && <AnaliseTab draw={draw} />}
      </div>
    </Modal>
  );
}
