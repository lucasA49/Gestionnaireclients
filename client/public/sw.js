// ---------------------------------------------------------------
//  Service worker : rend l'application installable et rapide au démarrage.
//  Règles de sécurité :
//   - les réponses de l'API (/api/…) ne sont JAMAIS mises en cache (données personnelles) ;
//   - seuls les fichiers de l'interface (HTML, JS, CSS, polices, icônes) sont gardés en cache.
//  Pages : réseau d'abord (toujours la dernière version), cache seulement hors connexion.
// ---------------------------------------------------------------
const VERSION = 'v1'
const SHELL = `shell-${VERSION}`
const ASSETS = `assets-${VERSION}`
const OFFLINE_URL = '/offline.html'

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(['/', OFFLINE_URL, '/manifest.webmanifest'])).then(() => self.skipWaiting()))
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
