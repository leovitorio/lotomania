import { ativarNotificacoes, desativarNotificacoes, usePush } from '../lib/push.js';
import { showToast } from '../lib/toast.js';

export const PAGES = [
  { id: 'sorteios', icon: '📋', label: 'Sorteios' },
  { id: 'jogos', icon: '🎯', label: 'Meus Jogos' },
  { id: 'analise-geral', icon: '🔬', label: 'Análise Geral' },
];

/** Linha do menu com interruptor para ligar/desligar as notificações deste aparelho. */
function ToggleNotificacoes() {
  const push = usePush();
  const indisponivel = push.suporte !== 'ok' || push.permissao === 'denied';

  const alternar = async () => {
    if (push.carregando) return;
    showToast(push.ativo ? await desativarNotificacoes() : await ativarNotificacoes());
  };

  const dica = push.suporte === 'ios-install'
    ? 'Instale o app para ativar'
    : push.suporte === 'unsupported'
      ? 'Não suportado neste navegador'
      : push.permissao === 'denied'
        ? 'Bloqueadas no navegador'
        : push.ativo ? 'Ativadas' : 'Desativadas';

  return (
    <div
      className={`nav-item nav-toggle${push.ativo ? ' ligado' : ''}${indisponivel ? ' indisponivel' : ''}`}
      onClick={alternar}
      role="switch"
      aria-checked={push.ativo}
      aria-label="Notificações"
      title={`Notificações: ${dica}`}
    >
      <span className="nav-icon">{push.ativo ? '🔔' : '🔕'}</span>
      <span className="nav-label nav-toggle-texto">
        <span>Notificações</span>
        <small>{dica}</small>
      </span>
      <span className={`switch${push.ativo ? ' on' : ''}${push.carregando ? ' carregando' : ''}`} aria-hidden>
        <span className="switch-bola" />
      </span>
    </div>
  );
}

export default function Sidebar({ page, onNavigate, open, onClose, storage }) {
  return (
    <>
      <div className={`sidebar-backdrop${open ? ' visible' : ''}`} onClick={onClose} />
      <aside className={`sidebar${open ? ' open' : ''}`}>
        <div className="sidebar-logo">
          <svg viewBox="0 0 28 28" fill="none">
            <circle cx="8.5" cy="8.5" r="7" fill="#F7941D" opacity=".9" />
            <circle cx="19.5" cy="8.5" r="7" fill="#F7941D" opacity=".6" />
            <circle cx="8.5" cy="19.5" r="7" fill="#F7941D" opacity=".5" />
            <circle cx="19.5" cy="19.5" r="7" fill="#F7941D" opacity=".75" />
            <circle cx="14" cy="14" r="3.5" fill="#F7941D" opacity=".35" />
          </svg>
          <span className="sidebar-logo-text">Lotomania</span>
        </div>

        <nav className="sidebar-nav">
          {PAGES.map(p => (
            <div
              key={p.id}
              className={`nav-item${page === p.id ? ' active' : ''}`}
              onClick={() => onNavigate(p.id)}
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
