// Lets RepCheck open without signal. Built by sw/plugin.js, which fills in the version and the list of files.
// The page always comes from the network first, so a new release shows at the next open.
// The copy saved here is only used when there is no answer. Nothing from the API is ever stored.
const VERSION = '__VERSION__'
const FILES = __FILES__
const APP = `repcheck-app-${VERSION}`
const OTHER = 'repcheck-files' // pictures and icons, saved as they are used
const WAIT_MS = 5000 // on a signal this weak, open the saved copy

const isPage = (response) => (response.headers.get('content-type') || '').includes('text/html')

async function save() {
  const cache = await caches.open(APP)
  const page = await fetch('/', { cache: 'reload' })
  // During a release the page can still be the old one. Saving it with the new files would leave a broken copy.
  if (!page.ok || !(await page.clone().text()).includes('__ENTRY__')) throw new Error('Not this version yet')
  await Promise.all(FILES.map(async (file) => {
    // File names change with their content, so a copy from the last version is as good as a new one.
    const response = (await caches.match(file)) || (await fetch(file))
    if (!response.ok || isPage(response)) throw new Error(`Missing ${file}`)
    await cache.put(file, response)
  }))
  await cache.put('/', page)
}

/** Keeps this version and the one before it: a page still open on that one can load the rest of its files. */
async function tidy() {
  const old = (await caches.keys()).filter((k) => k.startsWith('repcheck-app-') && k !== APP)
  await Promise.all(old.slice(0, -1).map((k) => caches.delete(k)))
  await self.clients.claim()
}

async function openPage(request) {
  const saved = async () => (await caches.open(APP)).match('/')
  const network = fetch(request)
  network.catch(() => {})
  try {
    const response = await Promise.race([network, new Promise((_, reject) => setTimeout(reject, WAIT_MS, new Error('Slow')))])
    return response.status >= 500 ? (await saved()) || response : response
  } catch {
    return (await saved()) || network
  }
}

/** The saved copy now, and a fresh one for next time. */
async function openFile(event) {
  const cache = await caches.open(OTHER)
  const saved = await cache.match(event.request)
  const fresh = fetch(event.request).then(async (response) => {
    if (response.ok && response.status === 200 && !isPage(response)) await cache.put(event.request, response.clone())
    return response
  })
  if (!saved) return fresh
  event.waitUntil(fresh.catch(() => {}))
  return saved
}

self.addEventListener('install', (event) => { self.skipWaiting(); event.waitUntil(save()) })
self.addEventListener('activate', (event) => event.waitUntil(tidy()))
self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return
  if (request.mode === 'navigate') event.respondWith(openPage(request))
  else if (new URL(request.url).pathname.startsWith('/assets/')) event.respondWith(caches.match(request).then((saved) => saved || fetch(request)))
  else if (['image', 'manifest'].includes(request.destination)) event.respondWith(openFile(event))
})
