import { demoApi } from './demo'
import { httpApi } from './http'

const DEMO_KEY = 'repcheck-demo'

/** A real server is configured (the live site), so the demo is something a visitor chose. */
export const LIVE = !!import.meta.env.VITE_API_URL

function demoChosen() {
  try {
    // The admin page always talks to the live server, even in a browser that opened the demo.
    if (window.location.pathname.startsWith('/admin')) return false
    // A link like /?demo opens the login page at the demo's name step (for sharing).
    if (new URLSearchParams(window.location.search).has('demo')) {
      sessionStorage.setItem('repcheck-demo-ask', '1')
      window.history.replaceState(null, '', window.location.pathname)
    }
    return localStorage.getItem(DEMO_KEY) === '1'
  } catch {
    return false
  }
}

/** Sample data kept in this browser: when no server is configured, or when a visitor opens the demo. */
export const DEMO = !LIVE || demoChosen()

/** The data layer is picked once at load, so switching reloads the page. */
export const DEMO_NAME_KEY = 'repcheck-demo-name'

/** Whether a shared /?demo link brought the visitor here: the login page opens at the name step. */
export function demoAsked() {
  try { return sessionStorage.getItem('repcheck-demo-ask') === '1' } catch { return false }
}

/** Tells the server someone opened the demo (for the admin page). Fire and forget: it never holds the visitor up. */
function reportDemoVisit(name) {
  const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
  if (!LIVE || !name?.trim()) return
  try {
    fetch(`${base}/api/demo/visits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name.trim().slice(0, 40) }),
      keepalive: true,
    }).catch(() => {})
  } catch { /* offline: the demo still opens */ }
}

export function enterDemo(name) {
  reportDemoVisit(name)
  try {
    localStorage.setItem(DEMO_KEY, '1')
    if (name?.trim()) localStorage.setItem(DEMO_NAME_KEY, name.trim().slice(0, 40))
    sessionStorage.removeItem('repcheck-demo-ask')
  } catch { /* private mode: the reload still shows the login */ }
  window.location.assign('/')
}

export function leaveDemo() {
  try { localStorage.removeItem(DEMO_KEY) } catch { /* nothing stored */ }
  window.location.assign('/')
}

export const api = DEMO ? demoApi : httpApi
