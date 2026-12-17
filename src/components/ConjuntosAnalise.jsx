import { useMemo, useState } from 'react';
import { pad2, pad4 } from '../lib/draws.js';
import { TAMANHOS, analisarConjuntos } from '../lib/conjuntos.js';
import { useLoteria } from '../lib/loteriaContext.js';

const fmt = (v, casas = 1) => v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

const CAMINHOS = [
  { id: 'juntos', icone: '🤝', titulo: 'Saem juntos', desc: 'Conjuntos que mais se repetiram no mesmo concurso' },
  { id: 'separados', icone: '🚫', titulo: 'Não saem juntos', desc: 'Números frequentes que quase nunca saem no mesmo concurso' },
];

/** Análise de conjuntos de números (k a k) + sugestões de jogos pelo caminho escolhido. */
export default function ConjuntosAnalise({ base, onAbrirSugestoes }) {
  const cfg = useLoteria();
  const [k, setK] = useState(2);
  const [modo, setModo] = useState('juntos');
  const [verTodos, setVerTodos] = useState(false);

  const analise = useMemo(() => analisarConjuntos(base, cfg, k, modo), [base, cfg, k, modo]);

  const maxVezes = analise.conjuntos[0]?.vezes || 1;
  const maxEsperado = Math.max(1, ...analise.conjuntos.map(c => c.esperado));

  return (
    <div className="conj-card">
      <div className="conj-cabecalho">
        <span className="conj-icone">🧩</span>
        <div>
          <div className="conj-titulo">Conjuntos de números</div>
          <div className="conj-sub">{base.length} concursos analisados</div>
        </div>
      </div>

      <div className="conj-controles">
        <div className="conj-grupo">
          <span className="conj-rotulo">Números por conjunto</span>
          <div className="chips">
            {TAMANHOS.map(t => (
              <button key={t} className={`chip${k === t ? ' ativo' : ''}`} onClick={() => setK(t)}>{t}</button>
            ))}
          </div>
        </div>
        <div className="conj-grupo conj-grupo-largo">
          <span className="conj-rotulo">Caminho</span>
          <div className="conj-caminhos">
            {CAMINHOS.map(c => (
              <button key={c.id} className={`conj-caminho${modo === c.id ? ' ativo' : ''}`} onClick={() => setModo(c.id)}>
                <span className="conj-caminho-icone">{c.icone}</span>
                <span><b>{c.titulo}</b><small>{c.desc}</small></span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Ranking de conjuntos */}
      {analise.erro === 'pesado' ? (
        <div className="conj-aviso">
          São muitas combinações para analisar de uma vez. Escolha um horizonte menor (ex.: últimos 30) ou conjuntos com menos números.
        </div>
      ) : !base.length ? (
        <div className="conj-aviso">Sem sorteios para analisar.</div>
      ) : !analise.conjuntos.length ? (
        <div className="conj-aviso">
          {modo === 'juntos'
            ? `Nenhum conjunto de ${k} números saiu junto mais de uma vez nesse horizonte. Aumente o horizonte ou diminua o conjunto.`
            : 'Nenhum conjunto encontrado.'}
        </div>
      ) : (
        <div className="conj-lista">
          {analise.conjuntos.slice(0, verTodos ? undefined : 10).map((c, i) => (
            <div key={c.nums.join('-')} className="conj-linha">
              <span className="conj-pos">{pad2(i + 1)}</span>
              <div className="conj-bolas">
                {c.nums.map(n => <span key={n} className="conj-bola">{pad2(n)}</span>)}
              </div>
              <div className="conj-barra">
                <div
                  className={modo === 'juntos' ? 'conj-barra-juntos' : 'conj-barra-separados'}
                  style={{ width: `${Math.round(((modo === 'juntos' ? c.vezes / maxVezes : c.esperado / maxEsperado)) * 100)}%` }}
                />
              </div>
              <div className="conj-info">
                <b>{c.vezes === 0 ? 'nunca juntos' : `${c.vezes}× juntos`}</b>
                <small>
                  esperado ~{fmt(c.esperado)}
                  {c.ultimo && ` · último ${pad4(c.ultimo)}`}
                </small>
              </div>
            </div>
          ))}
          {analise.conjuntos.length > 10 && (
            <button className="btn btn-ghost btn-sm conj-ver-mais" onClick={() => setVerTodos(v => !v)}>
              {verTodos ? 'Ver menos' : `Ver mais (${analise.conjuntos.length})`}
            </button>
          )}
        </div>
      )}

      <div className="conj-abrir">
        <span>Quer jogos que nunca saíram montados com esses critérios (e com pares × ímpares)?</span>
        <button className="btn" onClick={onAbrirSugestoes}>✨ Abrir sugestões de jogos</button>
      </div>
    </div>
  );
}
