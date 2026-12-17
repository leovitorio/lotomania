import { useState } from 'react';
import ToggleNotificacoes from './ToggleNotificacoes.jsx';
import { Logo } from './EscolherLoteria.jsx';
import { useLoteria } from '../lib/loteriaContext.js';

export const PAGES = [
  { id: 'sorteios', icon: '📋', label: 'Sorteios', curto: 'Sorteios' },
  { id: 'jogos', icon: '🎯', label: 'Meus Jogos', curto: 'Jogos' },
  { id: 'analise-geral', icon: '🔬', label: 'Análise Geral', curto: 'Análise' },
];

export default function Sidebar({ page, onNavigate, open, onClose, storage }) {
  const cfg = useLoteria();
  // No computador o menu abre ao passar o mouse; depois de escolher uma tela ele recolhe
  // (e só volta a abrir quando o mouse sair e entrar de novo).
  const [recolhida, setRecolhida] = useState(false);

  const ir = id => {
    setRecolhida(true);
    onNavigate(id);
  };

  return (
    <>
      <div className={`sidebar-backdrop${open ? ' visible' : ''}`} onClick={onClose} />
      <aside
        className={`sidebar${open ? ' open' : ''}${recolhida && !open ? ' recolhida' : ''}`}
        onMouseLeave={() => setRecolhida(false)}
      >
        <div className="sidebar-logo">
          <Logo cor={cfg.cor} />
          <span className="sidebar-logo-text">{cfg.nome}</span>
        </div>

        <nav className="sidebar-nav">
          {PAGES.map(p => (
            <div
              key={p.id}
              className={`nav-item${page === p.id ? ' active' : ''}`}
              onClick={() => ir(p.id)}
            >
              <span className="nav-icon">{p.icon}</span>
              <span className="nav-label">{p.label}</span>
            </div>
          ))}
        </nav>

        <div className="sidebar-config">
          <ToggleNotificacoes />
        </div>

        <div className="sidebar-footer">
          <div className="storage-info">
            <div className={`storage-dot${storage.online ? ' ok' : ''}`} />
            <span className="storage-text">{storage.text}</span>
          </div>
        </div>
      </aside>
    </>
  );
}
