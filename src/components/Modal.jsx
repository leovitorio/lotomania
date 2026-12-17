/** Overlay + caixa de modal. Fecha ao clicar fora da caixa. */
export default function Modal({ onClose, className = '', style, overlayStyle, children }) {
  return (
    <div
      className="modal-overlay open"
      style={overlayStyle}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className={`modal ${className}`} style={style}>{children}</div>
    </div>
  );
}

export function ModalHeader({ title, onClose, children }) {
  return (
    <div className="modal-header-bar">
      <h3>{title}</h3>
      {children ?? <button className="modal-close-btn" onClick={onClose}>✕</button>}
    </div>
  );
}
