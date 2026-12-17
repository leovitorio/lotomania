/* Notificações push no navegador/celular. */
import { VAPID_PUBLIC_KEY } from './vapid.js';
import { saveSubscription } from './supabase.js';

const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

/** 'granted' | 'default' | 'denied' | 'ios-install' | 'unsupported' */
export function pushStatus() {
  if (!('serviceWorker' in navigator) || !('Notification' in window) || !('PushManager' in window)) {
    return isIos() && !isStandalone() ? 'ios-install' : 'unsupported';
  }
  return Notification.permission;
}

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('./sw.js').catch(e => console.error('Service worker:', e));
}

function urlBase64ToUint8Array(base64) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

/** Inscreve este aparelho e salva no Supabase. Devolve o novo status ou 'erro'. */
export async function ativarNotificacoes() {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return perm;
  return (await sincronizarInscricao()) ? 'granted' : 'erro';
}

/** Garante que a inscrição deste aparelho está salva (chamado ao abrir o app). */
export async function sincronizarInscricao() {
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub =
      (await reg.pushManager.getSubscription()) ||
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      }));
    const j = sub.toJSON();
    return await saveSubscription({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth });
  } catch (e) {
    console.error('Inscrição push:', e);
    return false;
  }
}
