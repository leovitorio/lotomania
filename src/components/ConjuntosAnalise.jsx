import { useEffect, useMemo, useState } from 'react';
import { pad2, pad4 } from '../lib/draws.js';
import { TAMANHOS, analisarConjuntos, sugerirJogos } from '../lib/conjuntos.js';
import { useLoteria } from '../lib/loteriaContext.js';

const fmt = (v, casas = 1) => v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

const CAMINHOS = [
  { id: 'juntos', icone: '🤝', titulo: 'Saem juntos', desc: 'Conjuntos que mais se repetiram no mesmo concurso' },
  { id: 'separados', icone: '🚫', titulo: 'Não saem juntos', desc: 'Números frequentes que quase nunca saem no mesmo concurso' },
];

/** Análise de conjuntos de números (k a k) + sugestões de jogos pelo caminho escolhido. */
export default function ConjuntosAnalise({ base, onSalvar }) {
  const cfg = useLoteria();
  const [k, setK] = useState(2);
  const [modo, setModo] = useState('juntos');
  const tamanhoPadrao = cfg.jogoMin === 1 ? cfg.jogoMax : cfg.jogoMin;
  const [tamanhoRaw, setTamanhoRaw] = useState(String(tamanhoPadrao));
  const [sugestoes, setSugestoes] = useState(null);
  const [verTodos, setVerTodos] = useState(false);

  const analise = useMemo(() => analisarConjuntos(base, cfg, k, modo), [base, cfg, k, modo]);
  useEffect(() => setSugestoes(null), [analise]);

  const tamanho = Math.min(cfg.jogoMax, Math.max(cfg.jogoMin, parseInt(tamanhoRaw) || tamanhoPadrao));
  const maxVezes = analise.conjuntos[0]?.vezes || 1;
  const maxEsperado = Math.max(1, ...analise.conjuntos.map(c => c.esperado));
  const caminho = CAMINHOS.find(c => c.id === modo);

  const gerar = () => setSugestoes(sugerirJogos(base, cfg, analise, modo, tamanho));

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

      {/* Sugestões */}
      {!analise.erro && base.length > 0 && (
        <div className="conj-sugestoes">
          <div className="conj-sug-topo">
            <div>
              <div className="conj-sug-titulo">✨ Sugestões de jogos · {caminho.icone} {caminho.titulo}</div>
              <div className="conj-sub">
                {modo === 'juntos'
                  ? 'Começa pelos conjuntos que mais saíram juntos e completa com os números mais frequentes.'
                  : 'Prioriza os números mais frequentes, sem fechar nenhum dos conjuntos que não costumam sair juntos.'}
              </div>
            </div>
            <label className="conj-tamanho">
              Números por jogo
              <input
                type="number" min={cfg.jogoMin} max={cfg.jogoMax} value={tamanhoRaw}
                onChange={e => setTamanhoRaw(e.target.value)} onBlur={() => setTamanhoRaw(String(tamanho))}
              />
            </label>
            <button className="btn" onClick={gerar}>{sugestoes ? '🔄 Gerar outras' : '✨ Gerar sugestões'}</button>
          </div>

          {sugestoes && (
            <div className="conj-sug-lista">
              {sugestoes.map((s, i) => (
                <div key={s.nums.join(',')} className="conj-sug">
                  <div className="conj-sug-cab">
                    <b>Sugestão {i + 1}</b>
                    <span>{s.nums.length} números</span>
                    <button
                      className="btn btn-sm"
                      onClick={() => onSalvar({ nome: `Conjuntos ${k} · ${caminho.titulo} ${i + 1}`, nums: s.nums })}
                    >
                      💾 Salvar
                    </button>
                  </div>
                  <div className="conj-sug-bolas">
                    {s.nums.map(n => <span key={n} className="conj-bola">{pad2(n)}</span>)}
                  </div>
                  <div className="conj-sug-teste">
                    Nos últimos {base.length} concursos teria feito <b>{fmt(s.teste.media)}</b> acertos em média,
                    no máximo <b>{s.teste.max}</b>, e seria premiado <b>{s.teste.premiados}</b> vez(es).
                  </div>
                </div>
              ))}
            </div>
          )}

          <p className="conj-nota">
            ⚠️ Cada sorteio é independente: conjuntos que saíram (ou não) juntos no passado não mudam a chance
            do próximo concurso. O teste acima olha para trás, nos mesmos concursos usados para montar o jogo,
            então tende a parecer melhor do que será no futuro.
          </p>
        </div>
      )}
    </div>
  );
}
