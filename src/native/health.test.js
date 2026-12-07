import { describe, expect, it } from 'vitest'
import { localDate, localIso, toSyncBody } from './health'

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
