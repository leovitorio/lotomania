import { memo, useMemo, useState } from 'react';
import ClassificacaoBloco from '../components/ClassificacaoBloco.jsx';
import ConjuntosAnalise from '../components/ConjuntosAnalise.jsx';
import { computeConsecutivos, pad2 } from '../lib/draws.js';
import { useLoteria } from '../lib/loteriaContext.js';
import { COR_FAIXAS, GRUPOS, corPorPct } from '../lib/constants.js';

const mono = "'JetBrains Mono',monospace";
const card = { background: '#fff', border: '1px solid var(--border)', borderRadius: 12, padding: '18px 20px', marginBottom: 16 };

function CardHeader({ children, right }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
      <span style={{ fontSize: '1.1rem' }}>🔁</span>
      <span style={{ fontWeight: 700, fontSize: '.95rem', color: 'var(--text)' }}>{children}</span>
      {right && <span style={{ fontSize: '.72rem', color: 'var(--muted2)', marginLeft: 'auto' }}>{right}</span>}
    </div>
  );
}

function Consecutivos({ base }) {
  const cfg = useLoteria();
  const { ranking, semRepeat } = useMemo(() => computeConsecutivos(base, cfg), [base, cfg]);

  if (!base.length) {
    return (
      <div style={card}>
        <CardHeader>Números Consecutivos</CardHeader>
        <p style={{ fontSize: '.8rem', color: 'var(--muted)', marginTop: 6 }}>Sem sorteios carregados para esta análise.</p>
      </div>
    );
  }

  const maxConsec = ranking[0]?.consec || 1;

  return (
    <div style={card}>
      <CardHeader right={`${base.length} concursos analisados`}>Números Consecutivos</CardHeader>
      <p style={{ fontSize: '.74rem', color: 'var(--muted)', marginBottom: 12 }}>
        Percentual de vezes que o número saiu novamente no sorteio imediatamente seguinte. Ordenado do mais ao menos recorrente.
      </p>

      {/* legenda faixas */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
        {COR_FAIXAS.map(f => (
          <span key={f.min} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 11, height: 11, borderRadius: '50%', background: f.cor, display: 'inline-block', flexShrink: 0, border: '1px solid rgba(0,0,0,.08)' }} />
            <span style={{ fontSize: '.7rem', color: 'var(--muted)' }}>{f.label} (≥{f.min}%)</span>
          </span>
        ))}
      </div>

      {/* ranking */}
      {ranking.map((r, i) => {
        const cf = corPorPct(r.pct);
        return (
          <div
            key={r.n}
            style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '7px 12px',
              background: i % 2 === 0 ? '#fafafa' : '#fff', borderRadius: 8,
              border: '1px solid var(--border)', marginBottom: 5,
            }}
          >
            <span style={{ fontSize: '.68rem', color: 'var(--muted2)', minWidth: 20, fontFamily: mono }}>{pad2(i + 1)}</span>
            <div style={{ width: 32, height: 32, borderRadius: '50%', background: cf.cor, color: cf.txt, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: mono, fontSize: '.68rem', fontWeight: 700, flexShrink: 0 }}>
              {pad2(r.n)}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ background: 'var(--border)', borderRadius: 99, height: 7, overflow: 'hidden' }}>
                <div style={{ width: `${Math.round((r.consec / maxConsec) * 100)}%`, height: '100%', background: cf.cor, borderRadius: 99, transition: 'width .3s' }} />
              </div>
            </div>
            <span style={{ fontFamily: mono, fontSize: '.72rem', color: cf.cor, fontWeight: 700, minWidth: 40, textAlign: 'right' }}>{r.pct}%</span>
            <span style={{ fontSize: '.68rem', color: 'var(--muted)', whiteSpace: 'nowrap', minWidth: 90, textAlign: 'right' }}>{r.consec}× de {r.total} saídas</span>
          </div>
        );
      })}

      {/* nunca repetiram */}
      <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
        <div style={{ fontSize: '.75rem', fontWeight: 700, color: 'var(--muted)', marginBottom: 8 }}>
          Nunca saíram em concursos consecutivos ({semRepeat.length} números):
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
          {semRepeat.map(n => (
            <div key={n} style={{ width: 32, height: 32, borderRadius: '50%', background: '#f0f0f0', color: '#aaa', border: '1px solid #ddd', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: mono, fontSize: '.65rem', fontWeight: 700, flexShrink: 0 }}>
              {pad2(n)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AnaliseGeralPage({ active, draws, onAbrirSugestoes }) {
  const cfg = useLoteria();
  const [qtdRaw, setQtdRaw] = useState('');
  const qtd = parseInt(qtdRaw);
  const base = useMemo(() => (!qtd || qtd <= 0 ? draws : draws.slice(-qtd)), [draws, qtd]);

  const info = base.length
    ? `(${base.length} de ${draws.length} concursos)`
    : draws.length ? `(${draws.length} concursos)` : '';

  return (
    <div className={`page${active ? ' active' : ''}`}>
      <div
        style={{
          display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 20,
          padding: '14px 18px', background: '#fff', border: '1px solid var(--border)', borderRadius: 'var(--radius)',
        }}
      >
        <span style={{ fontSize: '.82rem', fontWeight: 600, color: 'var(--muted)', whiteSpace: 'nowrap' }}>Analisar os últimos</span>
        <input
          type="number" value={qtdRaw} min="1" max="9999" placeholder="Todos" style={{ width: 100 }}
          onChange={e => setQtdRaw(e.target.value)} title="Deixe vazio para analisar todos os concursos"
        />
        <span style={{ fontSize: '.82rem', color: 'var(--muted)' }}>
          concursos <span style={{ color: 'var(--orange)', fontFamily: mono, fontWeight: 700 }}>{info}</span>
        </span>
        <div className="chips">
          {['10', '20', '30', ''].map(v => (
            <button key={v || 'todos'} className={`chip${qtdRaw === v ? ' ativo' : ''}`} onClick={() => setQtdRaw(v)}>
              {v || 'Todos'}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p style={{ fontSize: '.8rem', color: 'var(--muted)', margin: '4px 0 18px' }}>
          Classificação de todos os <b style={{ color: 'var(--orange)' }}>{cfg.numeros.length} números</b> da {cfg.nome} ({cfg.intervalo}) nos grupos abaixo.
        </p>
        {GRUPOS.map(g => <ClassificacaoBloco key={g.titulo} grupo={g} nums={cfg.numeros} variante="geral" />)}
        <ConjuntosAnalise base={base} onAbrirSugestoes={onAbrirSugestoes} />
        <Consecutivos base={base} />
      </div>
    </div>
  );
}

export default memo(AnaliseGeralPage);
