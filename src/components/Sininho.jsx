import { useEffect, useRef, useState } from 'react';
import { pad2, pad4 } from '../lib/draws.js';
import { ativarNotificacoes, pushStatus, sincronizarInscricao } from '../lib/push.js';
import { showToast } from '../lib/toast.js';

const CHAVE = 'lotomania:ultimoConcursoVisto';

const AVISOS = {
  'ios-install': 'No iPhone: toque em Compartilhar → "Adicionar à Tela de Início" e abra o app pelo ícone para ativar.',
  unsupported: 'Este navegador não suporta notificações.',
  denied: 'Notificações bloqueadas. Libere nas configurações do site no navegador.',
};

/** Sininho do topo: avisa concursos novos desde a última visita e ativa notificações. */
export default function Sininho({ draws, onOpenDraw }) {
  const [aberto, setAberto] = useState(false);
  const [status, setStatus] = useState(pushStatus);
  const [ultimoVisto, setUltimoVisto] = useState(() => {
    const v = parseInt(localStorage.getItem(CHAVE));
    return Number.isFinite(v) ? v : null;
  });
  const ref = useRef(null);
  const maxId = draws.length ? draws[draws.length - 1].id : null;

  // Primeira visita: considera tudo como já visto
  useEffect(() => {
    if (maxId !== null && ultimoVisto === null) {
      localStorage.setItem(CHAVE, maxId);
      setUltimoVisto(maxId);
    }
  }, [maxId, ultimoVisto]);

  // Mantém a inscrição deste aparelho salva no Supabase
  useEffect(() => {
    if (status === 'granted') sincronizarInscricao();
  }, [status]);

  // Fecha o painel ao clicar fora
  useEffect(() => {
    if (!aberto) return;
    const fora = e => {
      if (ref.current && !ref.current.contains(e.target)) {
        setAberto(false);
        if (maxId !== null) setUltimoVisto(maxId);
      }
    };
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, [aberto, maxId]);

  const novos = ultimoVisto === null ? [] : draws.filter(d => d.id > ultimoVisto).reverse();

  const alternar = () => {
    setAberto(a => !a);
    if (!aberto && maxId !== null) localStorage.setItem(CHAVE, maxId); // marca como visto
  };
  const fechar = () => {
    setAberto(false);
    if (maxId !== null) setUltimoVisto(maxId);
  };

  const ativar = async () => {
    if (AVISOS[status]) { showToast(AVISOS[status]); return; }
    const novo = await ativarNotificacoes();
    if (novo === 'erro') { showToast('⚠️ Não foi possível ativar. Tente de novo.'); return; }
    setStatus(novo);
    showToast(novo === 'granted' ? '🔔 Notificações ativadas neste aparelho!' : AVISOS[novo] || 'Notificações não ativadas.');
  };

  return (
    <div className="sininho" ref={ref}>
      <button className={`sininho-btn${aberto ? ' ativo' : ''}`} onClick={() => (aberto ? fechar() : alternar())} title="Avisos">
        🔔
        {novos.length > 0 && <span className="sininho-badge">{novos.length > 9 ? '9+' : novos.length}</span>}
      </button>

      {aberto && (
        <div className="sininho-painel">
          <div className="sininho-titulo">Avisos</div>

          {novos.length ? (
            <div className="sininho-lista">
              {novos.map(d => (
                <button key={d.id} className="sininho-item" onClick={() => { fechar(); onOpenDraw(d.id); }}>
                  <b>🎱 Saiu o concurso {pad4(d.id)}{d.data && <em> · {d.data}</em>}</b>
                  <span>{d.nums.map(pad2).join(' ')}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="sininho-vazio">Nenhum concurso novo desde a sua última visita.</div>
          )}

          <div className="sininho-rodape">
            {status === 'granted' ? (
              <span className="sininho-ok">✓ Notificações ativadas neste aparelho</span>
            ) : (
              <button className="btn btn-sm" style={{ width: '100%' }} onClick={ativar}>
                🔔 Avisar no celular quando sair resultado
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
