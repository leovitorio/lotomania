import { useMemo, useState } from 'react';
import Modal, { ModalHeader } from '../components/Modal.jsx';
import { pad2 } from '../lib/draws.js';
import { PESOS_PADRAO, TAMANHOS, distribuicaoPares, gerarSugestoes } from '../lib/conjuntos.js';
import { useLoteria } from '../lib/loteriaContext.js';
import { showToast } from '../lib/toast.js';

const fmt = (v, casas = 1) => v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
const HORIZONTES = ['10', '20', '30', ''];
const CRITERIOS = [
  { id: 'freq', icone: '📈', nome: 'Frequência', dica: 'números que mais saíram no horizonte' },
  { id: 'juntos', icone: '🤝', nome: 'Saem juntos', dica: 'conjuntos que mais se repetiram' },
  { id: 'separados', icone: '🚫', nome: 'Não saem juntos', dica: 'tira pontos de quem quase nunca sai junto' },
  { id: 'pares', icone: '⚖️', nome: 'Pares × ímpares', dica: 'proximidade da preferência escolhida' },
];
const NIVEIS = [{ v: 0, rotulo: 'Ignorar' }, { v: 1, rotulo: 'Normal' }, { v: 2, rotulo: 'Forte' }];
const corNota = n => (n >= 75 ? 'var(--green)' : n >= 45 ? '#e67e22' : 'var(--muted)');

/**
 * Janela de sugestões: gera jogos que nunca saíram combinando conjuntos que saem juntos,
 * conjuntos que não saem juntos e o equilíbrio de pares/ímpares. Salva os escolhidos.
 */
export default function SugestoesModal({ draws, onClose, onSalvar }) {
  const cfg = useLoteria();
  const [horizonteRaw, setHorizonteRaw] = useState('30');
  const [k, setK] = useState(2);
  const tamanhoPadrao = cfg.jogoMin === 1 ? cfg.jogoMax : cfg.jogoMin;
  const [tamanhoRaw, setTamanhoRaw] = useState(String(tamanhoPadrao));
  const [pares, setPares] = useState(undefined); // undefined = padrão do histórico · null = sem preferência
  const [pesos, setPesos] = useState(PESOS_PADRAO);
  const [resultado, setResultado] = useState(null);
  const [gerando, setGerando] = useState(false);
  const [selecionados, setSelecionados] = useState(() => new Set());
  const [salvos, setSalvos] = useState(() => new Set()); // já salvos um a um (janela continua aberta)
  const [nome, setNome] = useState(`Sugestão ${new Date().toLocaleDateString('pt-BR').slice(0, 5)}`);

  const horizonte = parseInt(horizonteRaw);
  const base = useMemo(() => (horizonte > 0 ? draws.slice(-horizonte) : draws), [draws, horizonte]);
  const tamanho = Math.min(cfg.jogoMax, Math.max(cfg.jogoMin, parseInt(tamanhoRaw) || tamanhoPadrao));

  /* Pares × ímpares: distribuição do horizonte e opções viáveis para o tamanho do jogo */
  const hist = useMemo(() => distribuicaoPares(base, cfg), [base, cfg]);
  const opcoesPares = useMemo(() => {
    const nPares = cfg.numeros.filter(n => n % 2 === 0).length;
    const minP = Math.max(0, tamanho - (cfg.numeros.length - nPares));
    const maxP = Math.min(nPares, tamanho);
    const media = base.length ? hist.reduce((t, q, p) => t + q * p, 0) / base.length / cfg.sorteados : 0.5;
    const centro = Math.round(tamanho * media);
    const mesmoTamanho = tamanho === cfg.sorteados;
    const lista = [];
    for (let p = Math.max(minP, centro - 3); p <= Math.min(maxP, centro + 3); p++) {
      lista.push({ p, pct: mesmoTamanho && base.length ? Math.round((hist[p] / base.length) * 100) : null });
    }
    const maisComum = mesmoTamanho && base.length ? lista.reduce((m, o) => (o.pct > m.pct ? o : m), lista[0]).p : centro;
    return { lista, padrao: maisComum, mesmoTamanho };
  }, [hist, base.length, tamanho, cfg]);
  const paresEscolhidos = pares === undefined ? opcoesPares.padrao : pares;

  const gerar = () => {
    setGerando(true);
    setSelecionados(new Set());
    setSalvos(new Set());
    // deixa a tela mostrar "Gerando…" antes do cálculo
    setTimeout(() => {
      setResultado(gerarSugestoes(base, draws, cfg, { k, tamanho, pares: paresEscolhidos, pesos, quantidade: 8 }));
      setGerando(false);
    }, 30);
  };

  const alternar = id => setSelecionados(s => {
    const n = new Set(s);
    n.has(id) ? n.delete(id) : n.add(id);
    return n;
  });

  const nomeDo = i => `${nome.trim() || 'Sugestão'} · ${i + 1}`;

  const salvar = () => {
    if (!resultado) { showToast('Gere as sugestões primeiro ✨'); return; }
    const escolhidos = resultado.sugestoes
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => selecionados.has(s.nums.join(',')) && !salvos.has(s.nums.join(',')));
    if (!escolhidos.length) { showToast('Toque nos jogos para marcar quais salvar'); return; }
    onSalvar(escolhidos.map(({ s, i }) => ({ nome: nomeDo(i), nums: s.nums })));
  };

  const salvarUm = (e, s, i) => {
    e.stopPropagation(); // não marca/desmarca o card
    const id = s.nums.join(',');
    setSalvos(v => new Set(v).add(id));
    setSelecionados(v => { const n = new Set(v); n.delete(id); return n; });
    onSalvar([{ nome: nomeDo(i), nums: s.nums }], { fechar: false });
  };

  const nuncaSaiuTxt = cfg.especiais.map(String).join(' nem ');

  return (
    <Modal onClose={onClose} className="modal-sugestoes">
      <ModalHeader title="Sugestões de jogos" onClose={onClose} />
      <div className="modal-body">
        <div className="sug-filtros">
          <div className="sug-filtro">
            <span className="conj-rotulo">Analisar os últimos</span>
            <div className="chips">
              {HORIZONTES.map(v => (
                <button key={v || 'todos'} className={`chip${horizonteRaw === v ? ' ativo' : ''}`} onClick={() => setHorizonteRaw(v)}>
                  {v || 'Todos'}
                </button>
              ))}
              <input
                type="number" min="1" placeholder="Outro" className="sug-input-curto"
                value={HORIZONTES.includes(horizonteRaw) ? '' : horizonteRaw}
                onChange={e => setHorizonteRaw(e.target.value)}
              />
            </div>
          </div>

          <div className="sug-filtro">
            <span className="conj-rotulo">Números por conjunto</span>
            <div className="chips">
              {TAMANHOS.map(t => <button key={t} className={`chip${k === t ? ' ativo' : ''}`} onClick={() => setK(t)}>{t}</button>)}
            </div>
          </div>

          <div className="sug-filtro">
            <span className="conj-rotulo">Números por jogo</span>
            <input
              type="number" min={cfg.jogoMin} max={cfg.jogoMax} value={tamanhoRaw} className="sug-input-curto"
              onChange={e => { setTamanhoRaw(e.target.value); setPares(undefined); }}
              onBlur={() => setTamanhoRaw(String(tamanho))}
            />
          </div>

          <div className="sug-filtro sug-filtro-largo">
            <span className="conj-rotulo">
              Preferência de pares × ímpares {opcoesPares.mesmoTamanho && <small>(% dos sorteios no horizonte)</small>}
            </span>
            <div className="chips">
              {opcoesPares.lista.map(o => (
                <button key={o.p} className={`chip chip-pares${paresEscolhidos === o.p ? ' ativo' : ''}`} onClick={() => setPares(o.p)}>
                  {o.p}P · {tamanho - o.p}I{o.pct !== null && <small>{o.pct}%</small>}
                </button>
              ))}
              <button className={`chip${paresEscolhidos === null ? ' ativo' : ''}`} onClick={() => setPares(null)}>Sem preferência</button>
            </div>
          </div>

          <div className="sug-filtro sug-filtro-largo">
            <span className="conj-rotulo">Peso de cada análise <small>(nenhuma exclui números: todas somam na nota)</small></span>
            <div className="sug-pesos">
              {CRITERIOS.map(c => (
                <div key={c.id} className="sug-peso">
                  <div className="sug-peso-nome"><span>{c.icone}</span><b>{c.nome}</b><small>{c.dica}</small></div>
                  <div className="sug-peso-niveis">
                    {NIVEIS.map(n => (
                      <button
                        key={n.v} className={`sug-nivel${pesos[c.id] === n.v ? ' ativo' : ''}`}
                        onClick={() => setPesos(p => ({ ...p, [c.id]: n.v }))}
                      >
                        {n.rotulo}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <button className="btn sug-gerar" onClick={gerar} disabled={gerando || !base.length}>
          {gerando ? 'Gerando…' : resultado ? '🔄 Gerar outras' : '✨ Gerar sugestões'}
        </button>

        {resultado && !gerando && (
          <>
            <div className="sug-dica">👆 Toque nos jogos para marcar vários e salve no rodapé, ou use <b>💾 Salvar este</b> em cada um.</div>
            <div className="sug-potencial">
              <div className="conj-rotulo">Números com mais potencial nessas análises</div>
              <div className="sug-potencial-lista">
                {resultado.ranking.slice(0, cfg.colunas === 5 ? 10 : 20).map(r => (
                  <div key={r.n} className="sug-pot" title={`Saiu ${r.freq}× no horizonte`}>
                    <span className="conj-bola">{pad2(r.n)}</span>
                    <small>{r.potencial}</small>
                  </div>
                ))}
              </div>
            </div>
            <div className="sug-resumo">
              {resultado.candidatos} jogos avaliados com {resultado.totalJuntos} conjuntos que saem juntos e {resultado.totalSeparados} que não saem juntos
              {resultado.pesado && ' (horizonte grande demais para "saem juntos" com esse tamanho de conjunto)'}.
              {resultado.descartados > 0 && <> {resultado.descartados} descartado(s) por já terem saído.</>}
            </div>

            <div className="sug-lista">
              {resultado.sugestoes.map((s, i) => {
                const id = s.nums.join(',');
                const sel = selecionados.has(id);
                const salvo = salvos.has(id);
                return (
                  <div
                    key={id} className={`sug-item${sel ? ' sel' : ''}${salvo ? ' salvo' : ''}`}
                    onClick={() => !salvo && alternar(id)} role="checkbox" aria-checked={sel}
                  >
                    <div className="sug-item-cab">
                      <span className={`sug-check${sel ? ' on' : ''}`}>{sel ? '✓' : ''}</span>
                      <b>Jogo {i + 1}</b>
                      <span className="sug-nota" style={{ color: corNota(s.nota), borderColor: corNota(s.nota) }}>Nota {s.nota}</span>
                      <span className="sug-tag ok">✅ nunca {cfg.sorteados === s.nums.length ? 'sorteado' : `fez ${nuncaSaiuTxt} acertos`}</span>
                    </div>
                    <div className="conj-sug-bolas">
                      {s.nums.map(n => <span key={n} className={`conj-bola${n % 2 === 0 ? ' par' : ''}`}>{pad2(n)}</span>)}
                    </div>
                    <div className="sug-tags">
                      <span className="sug-tag">🤝 {s.qJuntos} conjunto(s) que saem juntos</span>
                      <span className="sug-tag">📈 potencial médio {Math.round(s.potMedio * 100)}</span>
                      <span className="sug-tag">🚫 {s.qSeparados} que não saem juntos</span>
                      <span className="sug-tag">⚖️ {s.pares} pares · {s.nums.length - s.pares} ímpares</span>
                    </div>
                    <div className="conj-sug-teste">
                      Nos últimos {base.length} concursos: média de <b>{fmt(s.teste.media)}</b> acertos,
                      máximo <b>{s.teste.max}</b>, premiado <b>{s.teste.premiados}</b> vez(es).
                    </div>
                    <button className="btn btn-ghost btn-sm sug-salvar-um" disabled={salvo} onClick={e => salvarUm(e, s, i)}>
                      {salvo ? '✓ Salvo em Meus Jogos' : '💾 Salvar este'}
                    </button>
                  </div>
                );
              })}
            </div>

            <p className="conj-nota">
              ⚠️ Os critérios organizam a escolha, mas cada sorteio é independente: nenhum jogo aqui tem mais chance que outro
              de mesmo tamanho. O teste olha para trás, nos mesmos concursos usados para montar os jogos.
            </p>
          </>
        )}
      </div>

      <div className="modal-jogo-footer sug-rodape">
        <input type="text" value={nome} maxLength={30} onChange={e => setNome(e.target.value)} title="Nome dos jogos salvos" />
        <button className="btn btn-ghost" onClick={onClose}>Fechar</button>
        <button className={`btn${selecionados.size ? '' : ' btn-inativo'}`} onClick={salvar}>
          💾 Salvar {selecionados.size ? `${selecionados.size} jogo(s)` : 'selecionados'}
        </button>
      </div>
    </Modal>
  );
}
