/* Service worker: cache do app (abre rápido e funciona offline) + notificações push. */
const VERSAO = 'lotomania-v8';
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
  const url = caminho => new URL(caminho, self.registration.scope).href;
  // Tema da loteria: logo colorida e banner (imagem grande ao expandir) nas cores de cada uma
  const LOTERIAS = ['lotomania', 'lotofacil'];
  const loteria = LOTERIAS.includes(data.loteria) ? data.loteria : null;
  const icon = url(loteria ? `icons/notificacao-${loteria}-192.png` : 'icons/notificacao-192.png');
  const image = loteria && data.imagem !== false ? url(`icons/banner-${loteria}.jpg`) : undefined;
  const badge = url('icons/badge-96.png'); // silhueta da barra de status (o sistema pinta de branco)
  e.waitUntil(
    self.registration.showNotification(data.title || 'Loterias', {
      body: data.body || '',
      icon,
      badge,
      ...(image ? { image } : {}),
      timestamp: Date.now(),
      tag: data.tag || 'lotomania',
      data: { url: data.url || './' },
      // prêmio máximo: fica na tela até tocar e vibra num padrão próprio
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
