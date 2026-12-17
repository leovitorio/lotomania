export default function Topbar({ title, sub, onToggleMenu, children }) {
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
    </div>
  );
}
