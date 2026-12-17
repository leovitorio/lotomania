import { useEffect, useRef } from 'react';

const ICONES = {
  excluir: (
    <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" />
    </svg>
  ),
  salvar: (
    <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  ),
};

/** confirm = { title, msg (JSX), okLabel, danger, onOk } */
export default function ConfirmModal({ confirm, onClose }) {
  const okRef = useRef(null);
  useEffect(() => { okRef.current?.focus(); }, []);

  const proceed = () => {
    const cb = confirm.onOk;
    onClose();
    if (cb) cb();
  };

  return (
    <div className="confirm-overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="confirm-card" role="alertdialog" aria-modal="true" aria-labelledby="confirm-titulo">
        <div className={`confirm-icone${confirm.danger ? ' perigo' : ''}`}>
          {confirm.danger ? ICONES.excluir : ICONES.salvar}
        </div>
        <h3 id="confirm-titulo" className="confirm-titulo">{confirm.title || 'Confirmar'}</h3>
        <div className="confirm-msg">{confirm.msg}</div>
        <div className="confirm-botoes">
          <button className="confirm-btn cancelar" onClick={onClose}>Cancelar</button>
          <button ref={okRef} className={`confirm-btn ${confirm.danger ? 'perigo' : 'ok'}`} onClick={proceed}>
            {confirm.okLabel || 'Confirmar'}
          </button>
        </div>
      </div>
    </div>
  );
}
