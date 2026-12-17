import { pad2 } from '../lib/draws.js';
import { useLoteria } from '../lib/loteriaContext.js';
import { showToast } from '../lib/toast.js';

/** Grade com os números da loteria para escolher até `max` números. `selected` é um Set. */
export default function NumberPicker({ selected, onChange, max }) {
  const cfg = useLoteria();
  const toggle = n => {
    const next = new Set(selected);
    if (next.has(n)) {
      next.delete(n);
    } else {
      if (next.size >= max) { showToast(`Máximo de ${max} números!`); return; }
      next.add(n);
    }
    onChange(next);
  };

  return (
    <div className="pick-grid" style={{ gridTemplateColumns: `repeat(${cfg.colunas},1fr)` }}>
      {cfg.numeros.map(n => {
        const sel = selected.has(n);
        const disabled = !sel && selected.size >= max;
        return (
          <div
            key={n}
            className={`pick-cell${sel ? ' selected' : ''}${disabled ? ' disabled' : ''}`}
            onClick={() => toggle(n)}
          >
            {pad2(n)}
          </div>
        );
      })}
    </div>
  );
}
