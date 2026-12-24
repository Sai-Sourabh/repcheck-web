import { demoApi } from './demo'
import { httpApi } from './http'
import { DEMO, LIVE, openDemo } from './mode'

export { DEMO, LIVE, demoAsked, forgetDemoAsked, leaveDemo } from './mode'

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
  openDemo(name)
}

export const api = DEMO ? demoApi : httpApi
