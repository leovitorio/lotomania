import { useEffect, useState } from 'react';

export default function Topbar({ title, sub, onToggleMenu, children }) {
  const [fullscreen, setFullscreen] = useState(!!document.fullscreenElement);

  useEffect(() => {
    const onChange = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
    else document.exitFullscreen().catch(() => {});
  };

  return (
    <div className="topbar">
      <div id="menuToggle" onClick={onToggleMenu} title="Menu">
        <span /><span /><span />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="topbar-title">{title}</div>
        <div className="topbar-sub">{sub}</div>
      </div>
      {children}
      <button
        onClick={toggleFullscreen}
        title={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
        style={{
          background: 'none', border: `1px solid ${fullscreen ? 'var(--orange)' : 'var(--border)'}`,
          borderRadius: 8, width: 34, height: 34, cursor: 'pointer', display: 'flex',
          alignItems: 'center', justifyContent: 'center', fontSize: '1rem',
          color: fullscreen ? 'var(--orange)' : 'var(--muted)', transition: 'all .15s',
          flexShrink: 0, marginLeft: 8,
        }}
      >
        {fullscreen ? '✕' : '⛶'}
      </button>
    </div>
  );
}
