// Which data the app runs on, decided once at load. Imports nothing, so the store can read it too.

const VISIT = 'repcheck-demo' // session storage: the demo is open in this visit
const STARTING = 'repcheck-demo-start' // session storage: the next page load is the demo opening
const ASKED = 'repcheck-demo-ask'
export const DEMO_NAME_KEY = 'repcheck-demo-name'
export const DEMO_DATA_KEY = 'repcheck-demo-v3'
export const DEMO_DRAFT_KEY = 'repcheck-demo-draft'

/** A real server is configured (the live site), so the demo is something a visitor chose. */
export const LIVE = !!import.meta.env.VITE_API_URL

/** Refreshing or going back stays in the same visit. Opening the link again is a new one. */
function sameVisit() {
  const type = performance.getEntriesByType('navigation')[0]?.type
  return type === 'reload' || type === 'back_forward'
}

/** The demo lasts one visit, so whoever opens the link again gets the login page and the app download. */
function demoOpen() {
  try {
    // The admin page always talks to the live server, even in a browser that opened the demo.
    if (window.location.pathname.startsWith('/admin')) return false
    // A shared /?demo link opens the login page, even for someone logged in.
    const asked = new URLSearchParams(window.location.search).has('demo')
    if (asked) window.history.replaceState(null, '', window.location.pathname)
    localStorage.removeItem(VISIT) // It used to be remembered for good.
    const starting = sessionStorage.getItem(STARTING) === '1'
    sessionStorage.removeItem(STARTING)
    if (!starting && !sameVisit()) {
      sessionStorage.removeItem(VISIT)
      sessionStorage.removeItem(ASKED)
    }
    if (asked) sessionStorage.setItem(ASKED, '1')
    return sessionStorage.getItem(VISIT) === '1'
  } catch {
    return false
  }
}

/** Sample data kept in this browser: when no server is configured, or while a visitor has the demo open. */
export const DEMO = !LIVE || demoOpen()

/** Whether a shared /?demo link brought the visitor here. */
export function demoAsked() {
  try { return sessionStorage.getItem(ASKED) === '1' } catch { return false }
}

/** They logged in or signed up instead: let them into the app. */
export function forgetDemoAsked() {
  try { sessionStorage.removeItem(ASKED) } catch { /* nothing stored */ }
}

/** The data layer is picked once at load, so switching loads the page again. Every demo starts fresh. */
export function openDemo(name) {
  try {
    sessionStorage.setItem(VISIT, '1')
    sessionStorage.setItem(STARTING, '1')
    sessionStorage.removeItem(ASKED)
    localStorage.removeItem(DEMO_DATA_KEY)
    localStorage.removeItem(DEMO_DRAFT_KEY)
    if (name?.trim()) localStorage.setItem(DEMO_NAME_KEY, name.trim().slice(0, 40))
  } catch { /* private mode: the page still shows the login */ }
  window.location.assign('/')
}

export function leaveDemo() {
  try { sessionStorage.removeItem(VISIT) } catch { /* nothing stored */ }
  window.location.assign('/')
}
