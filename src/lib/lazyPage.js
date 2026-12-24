import { lazy } from 'react'

// After a new release the old page files are gone. A phone still running the old version
// then fails to load a page it hasn't opened yet. Reload once to pick up the new version;
// if it still fails within 10 seconds, show the error instead of reloading in a loop.
const KEY = 'repcheck-reloaded-for-update'

export function reloadForUpdate() {
  let last = 0
  try { last = Number(sessionStorage.getItem(KEY)) || 0 } catch { /* private mode */ }
  if (Date.now() - last < 10_000) return false
  try { sessionStorage.setItem(KEY, String(Date.now())) } catch { /* private mode */ }
  location.reload()
  return true
}

export const isStaleChunk = (error) =>
  /dynamically imported module|Importing a module script failed|error loading dynamically imported|Loading chunk|MIME type/i.test(String(error?.message || error))

export const lazyPage = (load) => lazy(() => load().catch((error) => {
  if (isStaleChunk(error) && reloadForUpdate()) return new Promise(() => {}) // the page is reloading
  throw error
}))
