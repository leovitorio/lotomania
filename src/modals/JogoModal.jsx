import { useState } from 'react';
import Modal, { ModalHeader } from '../components/Modal.jsx';
import NumberPicker from '../components/NumberPicker.jsx';
import { showToast } from '../lib/toast.js';
import { useLoteria } from '../lib/loteriaContext.js';

/** Cria ou edita um jogo (quantidade de números conforme a loteria). `jogo` = null para novo. */
export default function JogoModal({ jogo, inicial, onClose, onSave }) {
  const { jogoMin, jogoMax, espelho, numeros } = useLoteria();
  const [nome, setNome] = useState(jogo?.nome || inicial?.nome || '');
  const [selected, setSelected] = useState(() => new Set(jogo?.nums || inicial?.nums || []));

  const salvar = modo => {
    if (selected.size < jogoMin || selected.size > jogoMax) {
      showToast(jogoMin === 1 ? `Selecione até ${jogoMax} números.` : `Selecione de ${jogoMin} a ${jogoMax} números.`);
      return;
    }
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
        <div className="pick-counter">Selecionados: <b>{selected.size}</b> / {jogoMin === 1 ? jogoMax : `${jogoMin}–${jogoMax}`}</div>
        <NumberPicker selected={selected} onChange={setSelected} max={jogoMax} />
      </div>
      <div className="modal-jogo-footer">
        <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
        {espelho && (
          <button className="btn btn-ghost" onClick={() => salvar('espelho')} title={`Salva este jogo e um segundo com os ${numeros.length - jogoMax} números restantes`}>
            🪞 Criar Espelho
          </button>
        )}
        <button className="btn" onClick={() => salvar('normal')}>Salvar Jogo</button>
      </div>
    </Modal>
  );
}
