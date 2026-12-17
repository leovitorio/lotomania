import { memo } from 'react';
import { pad2 } from '../lib/draws.js';
import { useLoteria } from '../lib/loteriaContext.js';

/* Dimensões dos dois usos: aba "Análise" de um sorteio e tela "Análise Geral". */
const VARIANTES = {
  sorteio: {
    card: { padding: '16px 18px', marginBottom: 14 }, titulo: '.9rem', headMb: 14,
    ball: 30, ballFont: '.65rem', barH: 10, barMb: 14, barMin: '4px',
    grupoMb: 10, rowMb: 6, dot: 10, labelFont: '.75rem',
    nota: '* Números já classificados como primos, Fibonacci ou múltiplos de 3 foram excluídos desta análise.',
  },
  geral: {
    card: { padding: '18px 20px', marginBottom: 16 }, titulo: '.95rem', headMb: 4,
    ball: 34, ballFont: '.68rem', barH: 12, barMb: 16, barMin: '6px',
    grupoMb: 14, rowMb: 8, dot: 11, labelFont: '.78rem',
    nota: '* Excluídos os números já classificados como primos, Fibonacci ou múltiplos de 3.',
  },
};

const plural = (qtd, variante) =>
  variante === 'geral' ? `${qtd} números` : `${qtd} número${qtd !== 1 ? 's' : ''}`;

function Bolas({ nums, cor, texto, v, borda }) {
  if (!nums.length) return <span style={{ fontSize: '.75rem', color: 'var(--muted2)' }}>Nenhum</span>;
  return nums.map(n => (
    <div
      key={n}
      style={{
        width: v.ball, height: v.ball, borderRadius: '50%', background: cor, color: texto,
        border: borda, display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: "'JetBrains Mono',monospace", fontSize: v.ballFont, fontWeight: 700, flexShrink: 0,
      }}
    >
      {pad2(n)}
    </div>
  ));
}

function Grupo({ label, cor, corLabel, nums, pct, texto, borda, dotBorda, v, variante, style }) {
  return (
    <div style={style}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: v.rowMb }}>
        <span style={{ width: v.dot, height: v.dot, borderRadius: '50%', background: cor, border: dotBorda, display: 'inline-block', flexShrink: 0 }} />
        <span style={{ fontSize: v.labelFont, fontWeight: 700, color: corLabel }}>{label}</span>
        <span style={{ fontSize: '.72rem', color: 'var(--muted)', marginLeft: 'auto' }}>
          {plural(nums.length, variante)} · {pct}%
        </span>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
        <Bolas nums={nums} cor={cor} texto={texto} v={v} borda={borda} />
      </div>
    </div>
  );
}

/** Divide `nums` entre grupo A e B conforme `grupo` (ver GRUPOS em constants.js). */
function ClassificacaoBloco({ grupo: g, nums, variante = 'sorteio' }) {
  const cfg = useLoteria();
  const v = VARIANTES[variante];
  const base = g.filtro ? nums.filter(g.filtro) : nums;
  const grupoA = base.filter(g.simA);
  const grupoB = base.filter(n => !g.simA(n));
  const total = base.length;
  const pctA = total ? Math.round((grupoA.length / total) * 100) : 0;
  const pctB = total ? 100 - pctA : 0;
  const bordaA = variante === 'geral' ? '1px solid rgba(0,0,0,.08)' : undefined;
  const bordaB = variante === 'geral' ? '1px solid rgba(0,0,0,.08)' : '1px solid #ccc';

  return (
    <div style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: 12, ...v.card }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: v.headMb }}>
        <span style={{ fontSize: '1.1rem' }}>{g.icone}</span>
        <span style={{ fontWeight: 700, fontSize: v.titulo, color: 'var(--text)' }}>{g.titulo}</span>
        {variante === 'geral' ? (
          <span style={{ fontSize: '.72rem', color: 'var(--muted2)', marginLeft: 'auto' }}>{total} números analisados</span>
        ) : total < cfg.sorteados && (
          <span style={{ fontSize: '.68rem', color: 'var(--muted2)', marginLeft: 'auto' }}>{total} de {cfg.sorteados} números</span>
        )}
      </div>

      {g.filtro && (
        <div style={{ fontSize: '.68rem', color: 'var(--muted2)', marginBottom: 10 }}>{v.nota}</div>
      )}

      {total === 0 ? (
        <span style={{ fontSize: '.8rem', color: 'var(--muted2)' }}>Nenhum número disponível para esta análise.</span>
      ) : (
        <>
          {/* barra proporcional */}
          <div style={{ display: 'flex', borderRadius: 99, overflow: 'hidden', height: v.barH, marginBottom: v.barMb, gap: 2 }}>
            <div style={{ width: `${pctA}%`, background: g.corA, borderRadius: '99px 0 0 99px', transition: 'width .4s', minWidth: grupoA.length ? v.barMin : 0 }} />
            <div style={{ width: `${pctB}%`, background: g.corB, border: '1px solid #ccc', borderRadius: '0 99px 99px 0', transition: 'width .4s', minWidth: grupoB.length ? v.barMin : 0 }} />
          </div>

          <Grupo
            label={g.labelA} cor={g.corA} corLabel={g.corA} nums={grupoA} pct={pctA} texto={g.textoA}
            borda={bordaA} v={v} variante={variante} style={{ marginBottom: v.grupoMb }}
          />
          <Grupo
            label={g.labelB} cor={g.corB} corLabel="var(--muted)" nums={grupoB} pct={pctB} texto={g.textoB}
            borda={bordaB} dotBorda="1px solid #ccc" v={v} variante={variante}
          />
        </>
      )}
    </div>
  );
}

export default memo(ClassificacaoBloco);
