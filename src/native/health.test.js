import { describe, expect, it, vi } from 'vitest'
import { healthStatus, localDate, localIso, toSyncBody } from './health'

// Like a real Capacitor plugin: every property is a native call, `then` included,
// and an unknown native call never answers.
vi.mock('@capgo/capacitor-health', () => {
  const known = {
    isAvailable: async () => ({ available: true }),
    checkAuthorization: async () => ({ readAuthorized: ['steps', 'sleep'] }),
  }
  const Health = new Proxy({}, { get: (_t, prop) => known[prop] || (() => new Promise(() => {})) })
  return { Health }
})
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }))
vi.mock('../api', () => ({ api: {} }))
vi.mock('../store', () => ({ useAuth: () => null }))


describe('Health Connect to RepCheck', () => {
  it('writes times with the phone offset and dates by the local day', () => {
    const d = new Date(2026, 11, 7, 6, 30, 5)
    expect(localIso(d)).toMatch(/^2026-12-07T06:30:05[+-]\d{2}:\d{2}$/)
    expect(localDate(d)).toBe('2026-12-07')
  })

  it('sends stages when the watch has them, the session otherwise, and daily step totals', () => {
    const body = toSyncBody(
      [
        { startDate: '2026-12-06T18:00:00Z', endDate: '2026-12-07T01:00:00Z', sleepState: 'asleep',
          stages: [
            { startDate: '2026-12-06T18:00:00Z', endDate: '2026-12-06T20:00:00Z', stage: 'light' },
            { startDate: '2026-12-06T20:00:00Z', endDate: '2026-12-06T21:30:00Z', stage: 'deep' },
          ] },
        { startDate: '2026-12-07T08:00:00Z', endDate: '2026-12-07T08:45:00Z' },
      ],
      [{ startDate: new Date(2026, 11, 7).toISOString(), value: 8431.6 }],
    )
    expect(body.source).toBe('HEALTH_CONNECT')
    expect(body.sleep.map((s) => s.stage)).toEqual(['light', 'deep', 'asleep'])
    expect(new Date(body.sleep[1].end).toISOString()).toBe('2026-12-06T21:30:00.000Z')
    expect(body.steps).toEqual([{ date: '2026-12-07', count: 8432 }])
  })
})

describe('health status', () => {
  it('answers instead of waiting forever on the plugin proxy', async () => {
    const result = await Promise.race([healthStatus(), new Promise((r) => setTimeout(() => r('hung'), 1000))])
    expect(result).toEqual({ available: true, connected: true })
  })
})
