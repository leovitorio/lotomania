import Modal, { ModalHeader } from './Modal.jsx';

/** confirm = { title, msg (JSX), okLabel, danger, onOk } */
export default function ConfirmModal({ confirm, onClose }) {
  const proceed = () => {
    const cb = confirm.onOk;
    onClose();
    if (cb) cb();
  };

  return (
    <Modal onClose={onClose} style={{ maxWidth: 400 }} overlayStyle={{ zIndex: 1100 }}>
      <ModalHeader title={confirm.title || 'Confirmar'} onClose={onClose} />
      <div className="modal-body" style={{ padding: 20 }}>
        <p style={{ fontSize: '.9rem', color: 'var(--text)', lineHeight: 1.55 }}>{confirm.msg}</p>
      </div>
      <div className="modal-jogo-footer">
        <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
        <button className={confirm.danger ? 'btn btn-danger' : 'btn'} onClick={proceed}>
          {confirm.okLabel || 'Confirmar'}
        </button>
      </div>
    </Modal>
  );
}
