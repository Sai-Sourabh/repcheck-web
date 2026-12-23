import { beforeEach, describe, expect, it, vi } from 'vitest'

const storage = () => {
  const kept = new Map()
  return { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k), clear: () => kept.clear() }
}

let assigned
/** One page load. A new tab (or a closed and reopened app) starts with an empty session. */
async function load(type, { url = '/', newTab = false } = {}) {
  if (newTab) vi.stubGlobal('sessionStorage', storage())
  const [pathname, search = ''] = url.split('?')
  vi.stubGlobal('performance', { getEntriesByType: () => [{ type }], now: () => 0 })
  vi.stubGlobal('window', {
    location: { pathname, search: search && `?${search}`, assign: (to) => { assigned = to } },
    history: { replaceState: () => {} },
  })
  vi.resetModules()
  return import('./mode')
}

describe('the demo lasts one visit', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.com')
    vi.stubGlobal('localStorage', storage())
    vi.stubGlobal('sessionStorage', storage())
    assigned = null
  })

  it('opens, survives a refresh, and is over when the link is opened again', async () => {
    const login = await load('navigate')
    expect(login.DEMO).toBe(false)
    login.openDemo('Asha')
    expect(assigned).toBe('/')
    expect((await load('navigate')).DEMO).toBe(true)
    expect((await load('reload')).DEMO).toBe(true)
    expect((await load('back_forward')).DEMO).toBe(true)
    expect((await load('navigate')).DEMO).toBe(false) // same tab, link opened again
    expect((await load('reload')).DEMO).toBe(false)
  })

  it('is over in a new tab, also through the shared demo link', async () => {
    (await load('navigate')).openDemo('Asha')
    expect((await load('navigate')).DEMO).toBe(true)
    const again = await load('navigate', { url: '/?demo', newTab: true })
    expect(again.DEMO).toBe(false)
    expect(again.demoAsked()).toBe(true)
  })

  it('lets someone from the shared demo link into their account once they log in', async () => {
    const page = await load('navigate', { url: '/?demo' })
    expect(page.demoAsked()).toBe(true)
    expect((await load('reload')).demoAsked()).toBe(true)
    page.forgetDemoAsked()
    expect(page.demoAsked()).toBe(false)
    await load('navigate', { url: '/?demo' })
    expect((await load('navigate')).demoAsked()).toBe(false) // the plain link afterwards
  })

  it('lets go of people who opened the demo before it had an end', async () => {
    localStorage.setItem('repcheck-demo', '1')
    expect((await load('navigate')).DEMO).toBe(false)
    expect(localStorage.getItem('repcheck-demo')).toBe(null)
  })

  it('starts every demo fresh and ends it on Create account', async () => {
    localStorage.setItem('repcheck-demo-v3', '{"old":1}')
    localStorage.setItem('repcheck-demo-draft', '{"old":1}')
    localStorage.setItem('repcheck-draft', '{"mine":1}');
    (await load('navigate')).openDemo('Asha')
    expect(localStorage.getItem('repcheck-demo-v3')).toBe(null)
    expect(localStorage.getItem('repcheck-demo-draft')).toBe(null)
    expect(localStorage.getItem('repcheck-draft')).toBe('{"mine":1}')
    const demo = await load('navigate')
    demo.leaveDemo()
    expect((await load('navigate')).DEMO).toBe(false)
  })

  it('stays on the live server on the admin page', async () => {
    (await load('navigate')).openDemo('Asha')
    expect((await load('navigate', { url: '/admin' })).DEMO).toBe(false)
  })

  it('is always the demo without a server', async () => {
    vi.stubEnv('VITE_API_URL', '')
    expect((await load('navigate')).DEMO).toBe(true)
  })
})
