import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { reloadForUpdate } from './lib/lazyPage'
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'
import { DEMO } from './api'
import { useAuth } from './store'
import WakeNotice from './components/WakeNotice'
import App from './App'
import './index.css'

const WEEK = 7 * 24 * 60 * 60 * 1000
const API = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 60_000, gcTime: DEMO ? 5 * 60_000 : WEEK, retry: 1, refetchOnWindowFocus: false },
  },
})

// Live mode: start waking the server the moment the app opens, before any screen asks for data.
if (!DEMO) fetch(API + '/api/health', { mode: 'no-cors' }).catch(() => {})

// Live mode: keep the last data on the device so screens draw instantly and refresh in the background.
let storage
try { storage = window.localStorage } catch { storage = undefined }
const persister = !DEMO && storage ? createSyncStoragePersister({ storage, key: 'repcheck-cache', throttleTime: 1000 }) : null

// Never show one account's cached data to the next person who signs in.
useAuth.subscribe((state, prev) => { if (prev.token && !state.token) queryClient.clear() })

const app = (
  <BrowserRouter>
    <WakeNotice />
    <App />
  </BrowserRouter>
)

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {persister ? (
      <PersistQueryClientProvider client={queryClient}
        persistOptions={{ persister, maxAge: WEEK, buster: 'v2', dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === 'success' && q.queryKey[0] !== 'health-status' } }}>
        {app}
      </PersistQueryClientProvider>
    ) : (
      <QueryClientProvider client={queryClient}>{app}</QueryClientProvider>
    )}
  </React.StrictMode>,
)

// A preload for an old release failed: reload once to get the new one.
window.addEventListener('vite:preloadError', (event) => { if (reloadForUpdate()) event.preventDefault() })
