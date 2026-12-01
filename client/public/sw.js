// ---------------------------------------------------------------
//  Service worker : rend l'application installable et rapide au démarrage.
//  Règles de sécurité :
//   - les réponses de l'API (/api/…) ne sont JAMAIS mises en cache (données personnelles) ;
//   - seuls les fichiers de l'interface (HTML, JS, CSS, polices, icônes) sont gardés en cache.
//  Pages : réseau d'abord (toujours la dernière version), cache seulement hors connexion.
// ---------------------------------------------------------------
const VERSION = 'v3'
const SHELL = `shell-${VERSION}`
const ASSETS = `assets-${VERSION}`
const OFFLINE_URL = '/offline.html'

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(['/', OFFLINE_URL, '/manifest.webmanifest', '/icons/icon-192.png?v=2'])).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== ASSETS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return // jamais de cache pour les données

  // Navigation (pages) : réseau d'abord, version en cache si hors connexion
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone()
          if (res.ok) caches.open(SHELL).then((c) => c.put('/', copy))
          return res
        })
        .catch(async () => (await caches.match('/')) || caches.match(OFFLINE_URL)),
    )
    return
  }

  // Fichiers versionnés (/assets/…-hash.js) : cache d'abord, ils ne changent jamais
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone()
              caches.open(ASSETS).then((c) => c.put(request, copy))
            }
            return res
          }),
      ),
    )
  }
})

// ---------------------------------------------------------------
//  Notifications push : rappels de relance envoyés par le serveur
// ---------------------------------------------------------------
self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data?.text() }
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Gestionnaire Clients', {
      body: data.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: data.tag,
      renotify: Boolean(data.tag),
      data: { url: typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/' }, // uniquement des pages de l'application
    }),
  )
})

// Toucher la notification : ouvre (ou réutilise) l'application sur la bonne fiche
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || '/', self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      const win = wins.find((w) => new URL(w.url).origin === self.location.origin)
      if (win) return win.focus().then((w) => w.navigate(url))
      return self.clients.openWindow(url)
    }),
  )
})
