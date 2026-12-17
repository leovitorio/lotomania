import { useState } from 'react';
import Modal, { ModalHeader } from '../components/Modal.jsx';
import NumberPicker from '../components/NumberPicker.jsx';
import { showToast } from '../lib/toast.js';
import { useLoteria } from '../lib/loteriaContext.js';

/** Adiciona (draw = null) ou edita um sorteio: número do concurso + números sorteados. */
export default function SorteioModal({ draw, existingIds, onClose, onSave }) {
  const { sorteados } = useLoteria();
  const editando = !!draw;
  const [idRaw, setIdRaw] = useState(draw ? String(draw.id) : '');
  const [selected, setSelected] = useState(() => new Set(draw?.nums || []));
  // input type=date usa AAAA-MM-DD; guardamos DD/MM/AAAA
  const [dataIso, setDataIso] = useState(() => (draw?.data ? draw.data.split('/').reverse().join('-') : ''));

  const salvar = () => {
    const id = parseInt(idRaw);
    if (!id || id < 1) { showToast('⚠️ Informe o número do concurso.'); return; }
    if (selected.size !== sorteados) { showToast(`⚠️ Selecione exatamente ${sorteados} números.`); return; }
    if (!editando && existingIds.has(id)) {
      showToast(`⚠️ Concurso ${String(id).padStart(4, '0')} já existe.`);
      return;
    }
    const data = dataIso ? dataIso.split('-').reverse().join('/') : undefined;
    onSave({ id, nums: [...selected].sort((a, b) => a - b), data, editando });
  };

  return (
    <Modal onClose={onClose} className="modal-jogo">
      <ModalHeader title={editando ? 'Editar Sorteio' : 'Adicionar Sorteio'} onClose={onClose} />
      <div className="modal-body">
        <div className="jogo-nome-field">
          <label>Número do concurso</label>
          <input
            type="number" value={idRaw} placeholder="Ex: 2940" min="1" style={{ width: '100%' }}
            readOnly={editando} onChange={e => setIdRaw(e.target.value)}
          />
        </div>
        <div className="jogo-nome-field">
          <label>Data do sorteio</label>
          <input type="date" value={dataIso} onChange={e => setDataIso(e.target.value)} style={{ width: '100%' }} />
        </div>
        <div className="pick-counter">Números sorteados: <b>{selected.size}</b> / {sorteados}</div>
        <NumberPicker selected={selected} onChange={setSelected} max={sorteados} />
      </div>
      <div className="modal-jogo-footer">
        <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
        <button className="btn" onClick={salvar}>{editando ? 'Salvar Alterações' : 'Salvar Sorteio'}</button>
      </div>
    </Modal>
  );
}
