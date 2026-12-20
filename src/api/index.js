import { demoApi } from './demo'
import { httpApi } from './http'

const DEMO_KEY = 'repcheck-demo'

/** A real server is configured (the live site), so the demo is something a visitor chose. */
export const LIVE = !!import.meta.env.VITE_API_URL

function demoChosen() {
  try {
    // A link like /?demo opens the demo straight away (for sharing).
    if (new URLSearchParams(window.location.search).has('demo')) {
      localStorage.setItem(DEMO_KEY, '1')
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
export function enterDemo() {
  try { localStorage.setItem(DEMO_KEY, '1') } catch { /* private mode: the reload still shows the login */ }
  window.location.assign('/')
}

export function leaveDemo() {
  try { localStorage.removeItem(DEMO_KEY) } catch { /* nothing stored */ }
  window.location.assign('/')
}

export const api = DEMO ? demoApi : httpApi
