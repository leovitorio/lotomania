/* Service worker: cache do app (abre rápido e funciona offline) + notificações push. */
const VERSAO = 'lotomania-v5';
const ESTATICOS = `${VERSAO}-estaticos`;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (!k.startsWith(VERSAO)) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Dados do Supabase: nunca cachear aqui (o app tem cache próprio e sincronização)
  if (url.hostname.endsWith('supabase.co')) return;

  // Página: rede primeiro (pega versão nova), cache se estiver offline
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(r => { const c = r.clone(); caches.open(ESTATICOS).then(ca => ca.put(req, c)); return r; })
        .catch(() => caches.match(req).then(r => r || caches.match(new URL('./', self.registration.scope))))
    );
    return;
  }

  // Arquivos com hash no nome, ícones e fontes: cache primeiro (nunca mudam)
  const imutavel =
    (url.origin === self.location.origin && /\/(assets|icons)\//.test(url.pathname)) ||
    url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (imutavel) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(r => {
        if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(ESTATICOS).then(ca => ca.put(req, c)); }
        return r;
      }))
    );
  }
});

self.addEventListener('push', e => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch { data = { body: e.data ? e.data.text() : '' }; }
  const icon = new URL('icons/notificacao-192.png', self.registration.scope).href; // logo colorida
  const badge = new URL('icons/badge-96.png', self.registration.scope).href;      // silhueta da barra de status
  e.waitUntil(
    self.registration.showNotification(data.title || 'Lotomania', {
      body: data.body || '',
      icon,
      badge,
      tag: data.tag || 'lotomania',
      data: { url: data.url || './' },
      // 0 ou 20 acertos: fica na tela até tocar e vibra num padrão próprio
      ...(data.especial
        ? { requireInteraction: true, renotify: true, vibrate: [400, 120, 400, 120, 400, 120, 900] }
        : { vibrate: [200] }),
    })
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      const app = list.find(c => c.url.startsWith(self.registration.scope) && 'focus' in c);
      if (app) {
        // App já aberto: leva para a loteria (e comemoração) da notificação
        return app.focus().then(c => (new URL(url).search && c?.navigate ? c.navigate(url).catch(() => c) : c));
      }
      return self.clients.openWindow(url);
    })
  );
});
