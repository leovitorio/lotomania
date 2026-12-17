import { memo } from 'react';
import { pad2, pad4 } from '../lib/draws.js';
import { useLoteria } from '../lib/loteriaContext.js';

/** Card de um concurso. Com `jogoSet`, destaca os acertos e a faixa de prêmio. */
function DrawCard({ draw, jogoSet, onOpen }) {
  const cfg = useLoteria();
  if (!jogoSet) {
    return (
      <div className="draw-card" onClick={() => onOpen(draw.id)} title="Ver atraso dos números">
        <div className="draw-number"><span>concurso</span>{pad4(draw.id)}{draw.data && <span className="draw-data">{draw.data}</span>}</div>
        <div className="balls">
          {draw.nums.map(n => <div key={n} className="ball">{pad2(n)}</div>)}
        </div>
        <div style={{ color: 'var(--muted2)', fontSize: '.9rem', paddingLeft: 4 }}>›</div>
      </div>
    );
  }

  const matches = draw.nums.filter(n => jogoSet.has(n)).length;
  const premio = cfg.premios[matches];
  const isJackpot = !!premio?.especial;
  const premioClass = premio?.classe;

  return (
    <div className={premioClass ? `draw-card ${premioClass}` : 'draw-card'} onClick={() => onOpen(draw.id)}>
      <div className="draw-number">
        <span>concurso</span>{pad4(draw.id)}
        {draw.data && <span className="draw-data">{draw.data}</span>}
        <span style={{ color: premio?.cor || 'var(--muted)', fontSize: '.6rem', fontWeight: 700 }}>
          {matches} acerto{matches !== 1 ? 's' : ''}
        </span>
      </div>
      <div className="balls">
        {draw.nums.map(n => (
          <div key={n} className={jogoSet.has(n) ? 'ball match-green' : 'ball'}>{pad2(n)}</div>
        ))}
      </div>
      {isJackpot && <span className="card-star">⭐</span>}
      <div style={{ color: 'var(--muted2)', fontSize: '.9rem', paddingLeft: 2 }}>›</div>
    </div>
  );
}

export default memo(DrawCard);
