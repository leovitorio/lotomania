/* Notificações push: estado compartilhado (menu, sininho) + ativar/desativar. */
import { useSyncExternalStore } from 'react';
import { VAPID_PUBLIC_KEY } from './vapid.js';
import { removeSubscription, saveSubscription } from './supabase.js';

const K_DESLIGADAS = 'lotomania:notificacoes:desligadas';

const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

function suporte() {
  if (!('serviceWorker' in navigator) || !('Notification' in window) || !('PushManager' in window)) {
    return isIos() && !isStandalone() ? 'ios-install' : 'unsupported';
  }
  return 'ok';
}

/* ── Store ── */
let estado = {
  suporte: suporte(),                                             // 'ok' | 'ios-install' | 'unsupported'
  permissao: 'Notification' in window ? Notification.permission : 'default',
  ativo: false,                                                   // inscrito e não desligado pelo usuário
  carregando: true,
};
const ouvintes = new Set();
function definir(parcial) {
  estado = { ...estado, ...parcial };
  ouvintes.forEach(fn => fn());
}

export function usePush() {
  return useSyncExternalStore(
    fn => { ouvintes.add(fn); return () => ouvintes.delete(fn); },
    () => estado
  );
}

/* ── Inscrição ── */
function urlBase64ToUint8Array(base64) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

function mesmaChave(a, b) {
  if (!a) return false;
  const x = new Uint8Array(a);
  return x.length === b.length && x.every((v, i) => v === b[i]);
}

async function inscrever() {
  const reg = await navigator.serviceWorker.ready;
  const chave = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);
  let sub = await reg.pushManager.getSubscription();
  // Inscrição antiga feita com outra chave (ex.: outro projeto no mesmo endereço): refaz
  if (sub && !mesmaChave(sub.options.applicationServerKey, chave)) {
    await sub.unsubscribe();
    sub = null;
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave });
  const j = sub.toJSON();
  return saveSubscription({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth });
}

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('./sw.js').catch(e => console.error('Service worker:', e));
}

/** Ao abrir o app: descobre o estado e mantém a inscrição salva (se o usuário não desligou). */
export async function inicializarPush() {
  if (estado.suporte !== 'ok') { definir({ carregando: false }); return; }
  const desligadas = localStorage.getItem(K_DESLIGADAS) === '1';
  if (Notification.permission !== 'granted' || desligadas) {
    definir({ permissao: Notification.permission, ativo: false, carregando: false });
    return;
  }
  try {
    const ok = await inscrever();
    definir({ permissao: 'granted', ativo: ok, carregando: false });
  } catch (e) {
    console.error('Inscrição push:', e);
    definir({ ativo: false, carregando: false });
  }
}

/** Liga as notificações neste aparelho. Devolve uma mensagem para o usuário. */
export async function ativarNotificacoes() {
  if (estado.suporte === 'ios-install')
    return 'No iPhone: toque em Compartilhar → "Adicionar à Tela de Início" e abra o app pelo ícone para ativar.';
  if (estado.suporte === 'unsupported') return 'Este navegador não suporta notificações.';

  definir({ carregando: true });
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') {
    definir({ permissao: perm, ativo: false, carregando: false });
    return perm === 'denied'
      ? 'Notificações bloqueadas. Libere nas configurações do site no navegador.'
      : 'Notificações não ativadas.';
  }
  try {
    const ok = await inscrever();
    if (ok) localStorage.removeItem(K_DESLIGADAS);
    definir({ permissao: 'granted', ativo: ok, carregando: false });
    return ok ? '🔔 Notificações ativadas neste aparelho!' : '⚠️ Não foi possível ativar. Tente de novo.';
  } catch (e) {
    console.error('Inscrição push:', e);
    definir({ ativo: false, carregando: false });
    return '⚠️ Não foi possível ativar. Tente de novo.';
  }
}

/** Desliga as notificações neste aparelho (cancela a inscrição e remove do servidor). */
export async function desativarNotificacoes() {
  definir({ carregando: true });
  localStorage.setItem(K_DESLIGADAS, '1');
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await removeSubscription(sub.endpoint);
      await sub.unsubscribe();
    }
  } catch (e) {
    console.error('Desativar push:', e);
  }
  definir({ ativo: false, carregando: false });
  return '🔕 Notificações desativadas neste aparelho.';
}
