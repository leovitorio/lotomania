export const PAGES = [
  { id: 'sorteios', icon: '📋', label: 'Sorteios' },
  { id: 'jogos', icon: '🎯', label: 'Meus Jogos' },
  { id: 'analise-geral', icon: '🔬', label: 'Análise Geral' },
];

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
