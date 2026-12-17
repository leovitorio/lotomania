import { ativarNotificacoes, desativarNotificacoes, usePush } from '../lib/push.js';
import { showToast } from '../lib/toast.js';

/** Interruptor para ligar/desligar as notificações deste aparelho (menu lateral e sininho). */
export default function ToggleNotificacoes({ className = 'nav-item' }) {
  const push = usePush();
  const indisponivel = push.suporte !== 'ok' || push.permissao === 'denied';

  const alternar = async () => {
    if (push.carregando) return;
    showToast(push.ativo ? await desativarNotificacoes() : await ativarNotificacoes());
  };

  const dica = push.suporte === 'ios-install'
    ? 'Instale o app para ativar'
    : push.suporte === 'unsupported'
      ? 'Não suportado neste navegador'
      : push.permissao === 'denied'
        ? 'Bloqueadas no navegador'
        : push.ativo ? 'Ativadas' : 'Desativadas';

  return (
    <div
      className={`${className} nav-toggle${push.ativo ? ' ligado' : ''}${indisponivel ? ' indisponivel' : ''}`}
      onClick={alternar}
      role="switch"
      aria-checked={push.ativo}
      aria-label="Notificações"
      title={`Notificações: ${dica}`}
    >
      <span className="nav-icon">{push.ativo ? '🔔' : '🔕'}</span>
      <span className="nav-label nav-toggle-texto">
        <span>Notificações</span>
        <small>{dica}</small>
      </span>
      <span className={`switch${push.ativo ? ' on' : ''}${push.carregando ? ' carregando' : ''}`} aria-hidden>
        <span className="switch-bola" />
      </span>
    </div>
  );
}
