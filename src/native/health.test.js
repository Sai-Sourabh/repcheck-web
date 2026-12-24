import { describe, expect, it, vi } from 'vitest'
import { GOOGLE_FIT, SAMSUNG_HEALTH, sourceName, healthStatus, localDate, localIso, pickSteps, toSyncBody, withSamsung } from './health'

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
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true }, registerPlugin: () => ({}) }))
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

describe('steps from the right app', () => {
  const at = (h) => new Date(2026, 11, 8, h).toISOString()
  const buckets = [{ startDate: new Date(2026, 11, 7).toISOString(), value: 9000 }, { startDate: new Date(2026, 11, 8).toISOString(), value: 3887 }]
  it("uses Samsung Health's count when it has the day, the combined total otherwise", () => {
    const raw = [
      { sourceId: SAMSUNG_HEALTH, startDate: at(9), value: 2000 },
      { sourceId: SAMSUNG_HEALTH, startDate: at(10), value: 1100 },
      { sourceId: 'com.google.android.apps.fitness', startDate: at(9), value: 2500 },
    ]
    expect(pickSteps(raw, buckets)).toEqual([{ date: '2026-12-07', count: 9000 }, { date: '2026-12-08', count: 3100 }])
  })
})

describe('one source per day', () => {
  const at = (d, h) => new Date(2026, 11, d, h).toISOString()
  const buckets = [7, 8, 9].map((d) => ({ startDate: new Date(2026, 11, d).toISOString(), value: 9999 }))
  it('watch first, then Google Fit, then the total; never added together', () => {
    const raw = [
      { sourceId: SAMSUNG_HEALTH, startDate: at(7, 9), value: 3100 },
      { sourceId: GOOGLE_FIT, startDate: at(7, 9), value: 3962 },
      { sourceId: GOOGLE_FIT, startDate: at(8, 9), value: 5000 },
      { sourceId: 'com.other.watchapp', deviceType: 'watch', startDate: at(9, 9), value: 4200 },
      { sourceId: GOOGLE_FIT, startDate: at(9, 9), value: 4800 },
    ]
    expect(pickSteps(raw, buckets).map((d) => d.count)).toEqual([3100, 5000, 4200])
  })
  it("counts only the watch's own records when Samsung Health also logs the phone", () => {
    const raw = [
      { sourceId: SAMSUNG_HEALTH, deviceType: 'watch', startDate: at(8, 9), value: 4484 },
      { sourceId: SAMSUNG_HEALTH, deviceType: 'phone', startDate: at(8, 10), value: 148 },
      { sourceId: GOOGLE_FIT, deviceType: 'phone', startDate: at(8, 9), value: 5000 },
    ]
    expect(pickSteps(raw, buckets)[1].count).toBe(4484)
  })
})

it('names apps in plain words, never raw package ids', () => {
  expect(sourceName('com.android.healthconnect.phone.j9a16e22e42743cc3')).toBe('This phone (Health Connect)')
  expect(sourceName(SAMSUNG_HEALTH)).toBe('Samsung Health')
  expect(sourceName(GOOGLE_FIT)).toBe('Google Fit')
  expect(sourceName('com.strava')).toBe('Strava')
  expect(sourceName('com.vendor.stepcounter')).toBe('Stepcounter')
})

describe('withSamsung', () => {
  const body = { source: 'HEALTH_CONNECT', steps: [{ date: '2026-12-19', count: 5000 }], sleep: [] }
  it('uses Samsung Health steps and nights, and sends no samples to work sleep out from', () => {
    const night = { date: '2026-12-20', score: 83, asleepMinutes: 389 }
    const out = withSamsung({ ...body, sleep: [{ stage: 'deep' }] }, { steps: [{ date: '2026-12-19', count: 6240 }, { date: '2026-12-18', count: 0 }], nights: [night] })
    expect(out.steps).toEqual([{ date: '2026-12-19', count: 6240 }])
    expect(out.watchNights).toEqual([night])
    expect(out.sleep).toEqual([])
    expect(out.sleepScores).toBeUndefined()
  })
  it('keeps Health Connect steps when Samsung has none, and leaves the body alone without Samsung', () => {
    expect(withSamsung(body, { steps: [], sleepScores: [] }).steps).toEqual(body.steps)
    expect(withSamsung(body, null)).toBe(body)
  })
})
