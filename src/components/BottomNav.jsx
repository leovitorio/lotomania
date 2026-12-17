import { PAGES } from './Sidebar.jsx';
import { Logo } from './EscolherLoteria.jsx';
import { useLoteria } from '../lib/loteriaContext.js';

/** Barra de navegação inferior com ícones (só no celular; no computador fica o menu lateral). */
export default function BottomNav({ page, onNavigate, onTrocarLoteria }) {
  const cfg = useLoteria();
  return (
    <nav className="bottom-nav" aria-label="Navegação">
      {PAGES.map(p => (
        <button
          key={p.id}
          className={`bottom-nav-item${page === p.id ? ' ativo' : ''}`}
          onClick={() => onNavigate(p.id)}
          aria-current={page === p.id ? 'page' : undefined}
        >
          <span className="bottom-nav-icone">{p.icon}</span>
          <span className="bottom-nav-texto">{p.curto}</span>
        </button>
      ))}
      <button className="bottom-nav-item" onClick={onTrocarLoteria} title="Trocar de loteria">
        <span className="bottom-nav-icone"><Logo cor={cfg.cor} tamanho={22} /></span>
        <span className="bottom-nav-texto">Loteria</span>
      </button>
    </nav>
  );
}
