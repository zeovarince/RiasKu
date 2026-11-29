const SHELL_CACHE = 'riasku-shell-v2'
const API_CACHE = 'riasku-api-public-v1'
const ALLOWED_CACHES = [SHELL_CACHE, API_CACHE]

const PRECACHE_URLS = [
  '/',
  '/offline.html',
  '/manifest.webmanifest',
  '/favicon.ico',
  '/favicon.png',
  '/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
]

const FORBIDDEN_PREFIXES = [
  '/src/assets/brand/',
  '/auth/',
  '/api/admin',
  '/api/auth',
  '/api/cart',
  '/api/orders',
  '/api/payments',
  '/api/checkout',
  '/api/ai',
]

const PUBLIC_API_PATTERNS = [
  /^\/api\/products(?:\/\d+)?\/?$/,
  /^\/api\/categories\/?$/,
  /^\/api\/store-settings\/?$/,
]

const STATIC_ASSET_PREFIXES = [
  '/assets/',
  '/images/',
  '/icons/',
]

function isForbiddenPath(pathname) {
  return FORBIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix))
}

function isPublicApiPath(pathname) {
  return PUBLIC_API_PATTERNS.some((pattern) => pattern.test(pathname))
}

function isStaticAsset(pathname) {
  if (
    pathname === '/favicon.ico' ||
    pathname === '/favicon.png' ||
    pathname === '/favicon.svg' ||
    pathname === '/manifest.webmanifest'
  ) {
    return true
  }
  return STATIC_ASSET_PREFIXES.some((prefix) => pathname.startsWith(prefix))
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(PRECACHE_URLS))
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !ALLOWED_CACHES.includes(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

async function staleWhileRevalidate(cacheName, request) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request)

  const networkPromise = fetch(request)
    .then((response) => {
      if (response && response.ok && response.type === 'basic') {
        cache.put(request, response.clone())
      }
      return response
    })
    .catch(() => null)

  if (cached) {
    return cached
  }

  const networkResponse = await networkPromise
  if (networkResponse) {
    return networkResponse
  }

  return new Response('', { status: 504, statusText: 'Offline' })
}

self.addEventListener('fetch', (event) => {
  const { request } = event

  if (request.method !== 'GET') return
  if (request.headers.has('authorization')) return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  const { pathname } = url

  if (isForbiddenPath(pathname)) {
    return
  }

  if (request.mode === 'navigate') {
    if (pathname.startsWith('/admin')) {
      event.respondWith(
        fetch(request).catch(() => caches.match('/offline.html'))
      )
      return
    }

    event.respondWith(
      fetch(request)
        .then((response) => {
          if (pathname === '/' && response && response.ok) {
            const copy = response.clone()
            caches.open(SHELL_CACHE).then((cache) => cache.put('/', copy))
          }
          return response
        })
        .catch(async () => {
          const cachedShell = await caches.match('/')
          if (cachedShell) return cachedShell
          return caches.match('/offline.html')
        })
    )
    return
  }

  if (isPublicApiPath(pathname)) {
    event.respondWith(staleWhileRevalidate(API_CACHE, request))
    return
  }

  if (isStaticAsset(pathname)) {
    event.respondWith(staleWhileRevalidate(SHELL_CACHE, request))
  }
})

