import { useState } from 'react';
import Modal, { ModalHeader } from '../components/Modal.jsx';
import NumberPicker from '../components/NumberPicker.jsx';
import { showToast } from '../lib/toast.js';

/** Cria ou edita um jogo (1–50 números). `jogo` = null para novo. */
export default function JogoModal({ jogo, onClose, onSave }) {
  const [nome, setNome] = useState(jogo?.nome || '');
  const [selected, setSelected] = useState(() => new Set(jogo?.nums || []));

  const salvar = modo => {
    if (selected.size < 1 || selected.size > 50) { showToast('Selecione entre 1 e 50 números.'); return; }
    onSave({ nome: nome.trim() || 'Sem nome', selected, modo });
  };

  return (
    <Modal onClose={onClose} className="modal-jogo">
      <ModalHeader title={jogo ? 'Editar Jogo' : 'Novo Jogo'} onClose={onClose} />
      <div className="modal-body">
        <div className="jogo-nome-field">
          <label>Nome do jogo</label>
          <input
            type="text" value={nome} maxLength={40} onChange={e => setNome(e.target.value)}
            placeholder="Ex: Jogo da família, Sorte grande…"
          />
        </div>
        <div className="pick-counter">Selecionados: <b>{selected.size}</b> / 50</div>
        <NumberPicker selected={selected} onChange={setSelected} max={50} />
      </div>
      <div className="modal-jogo-footer">
        <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
        <button className="btn btn-ghost" onClick={() => salvar('espelho')} title="Salva este jogo e um segundo com os 50 números restantes">
          🪞 Criar Espelho
        </button>
        <button className="btn" onClick={() => salvar('normal')}>Salvar Jogo</button>
      </div>
    </Modal>
  );
}
