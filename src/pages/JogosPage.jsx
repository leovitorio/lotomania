import { memo } from 'react';
import { pad2 } from '../lib/draws.js';

function JogosPage({ active, jogos, onNovo, onEditar, onExcluir, onUsar }) {
  return (
    <div className={`page${active ? ' active' : ''}`}>
      <div className="jogos-header">
        <h2>Meus Jogos</h2>
        <button className="btn" onClick={onNovo}>＋ Novo Jogo</button>
      </div>

      <div className="jogos-grid">
        {!jogos.length ? (
          <div className="jogos-empty">
            <div className="empty-icon">🎯</div>
            <p>Nenhum jogo cadastrado ainda.<br />Clique em <b>+ Novo Jogo</b> para começar.</p>
          </div>
        ) : (
          jogos.map(j => (
            <div key={j.id} className="jogo-card">
              <div className="jogo-card-top">
                <div className="jogo-nome">{j.nome || 'Sem nome'}</div>
                <div className="jogo-actions">
                  <button className="btn btn-ghost btn-sm" onClick={() => onUsar(j)} title="Ver nos Sorteios">📋 Usar</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => onEditar(j)}>✏️</button>
                  <button className="btn btn-danger btn-sm" onClick={() => onExcluir(j)}>🗑️</button>
                </div>
              </div>
              <div className="jogo-balls">
                {j.nums.map(n => <div key={n} className="jogo-ball">{pad2(n)}</div>)}
              </div>
              <div className="jogo-data">Criado em {j.criadoEm || '—'} · {j.nums.length} números</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default memo(JogosPage);
