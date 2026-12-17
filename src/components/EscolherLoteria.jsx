import { useEffect } from 'react';
import { LISTA_LOTERIAS } from '../lib/loterias.js';
import { useLoteria } from '../lib/loteriaContext.js';

/** Logo (4 bolas) na cor da loteria. */
export function Logo({ cor, tamanho = 28 }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" width={tamanho} height={tamanho} aria-hidden>
      <circle cx="8.5" cy="8.5" r="7" fill={cor} opacity=".9" />
      <circle cx="19.5" cy="8.5" r="7" fill={cor} opacity=".6" />
      <circle cx="8.5" cy="19.5" r="7" fill={cor} opacity=".5" />
      <circle cx="19.5" cy="19.5" r="7" fill={cor} opacity=".75" />
      <circle cx="14" cy="14" r="3.5" fill={cor} opacity=".35" />
    </svg>
  );
}

/** Botão do topo: mostra a loteria atual e abre a troca. */
export function BotaoLoteria({ onClick }) {
  const cfg = useLoteria();
  return (
    <button className="loteria-btn" onClick={onClick} title="Trocar de loteria">
      <span className="loteria-btn-ponto" />
      <span className="loteria-btn-nome">{cfg.nome}</span>
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />
      </svg>
    </button>
  );
}

const detalhes = cfg => [
  `${cfg.numeros.length} números (${cfg.intervalo})`,
  `${cfg.sorteados} sorteados`,
  `Sorteios ${cfg.dias}`,
];

/**
 * Escolha da loteria. No primeiro acesso ocupa a tela toda e não pode ser fechada;
 * depois, abre pelo botão do topo (ou da barra inferior) para trocar.
 */
export default function EscolherLoteria({ primeiroAcesso = false, atual, onEscolher, onClose }) {
  useEffect(() => {
    if (primeiroAcesso) return;
    const esc = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [primeiroAcesso, onClose]);

  return (
    <div
      className={`loteria-overlay${primeiroAcesso ? ' inicial' : ''}`}
      onClick={primeiroAcesso ? undefined : e => e.target === e.currentTarget && onClose()}
    >
      <div className="loteria-card" role="dialog" aria-modal="true" aria-labelledby="loteria-titulo">
        {!primeiroAcesso && <button className="loteria-fechar" onClick={onClose} aria-label="Fechar">✕</button>}
        <h2 id="loteria-titulo">{primeiroAcesso ? 'Bem-vindo! 👋' : 'Trocar de loteria'}</h2>
        <p className="loteria-sub">
          {primeiroAcesso
            ? 'Qual loteria você quer acompanhar? Você pode trocar quando quiser pelo botão no topo.'
            : 'Seus jogos e sorteios ficam separados por loteria.'}
        </p>

        <div className="loteria-opcoes">
          {LISTA_LOTERIAS.map(l => (
            <button
              key={l.id}
              className={`loteria-opcao${atual === l.id ? ' atual' : ''}`}
              style={{ '--cor': l.cor, '--cor-suave': l.corSuave }}
              onClick={() => onEscolher(l.id)}
              autoFocus={atual === l.id}
            >
              <Logo cor={l.cor} tamanho={52} />
              <span className="loteria-opcao-texto">
                <span className="loteria-opcao-nome">{l.nome}</span>
                <span className="loteria-opcao-info">
                  {detalhes(l).map(d => <span key={d}>{d}</span>)}
                </span>
              </span>
              {atual === l.id && <span className="loteria-opcao-atual">✓ Atual</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
