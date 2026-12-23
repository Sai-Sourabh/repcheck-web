import { afterEach, describe, expect, it, vi } from 'vitest'
import { asText, feel, openPaths, percentile, runSpeedTest, seconds } from './speedTest'

const answer = (body, status = 200) => ({ ok: status < 400, status, json: async () => body })
afterEach(() => vi.unstubAllGlobals())

describe('speed test', () => {
  it('sums up the times', () => {
    expect(percentile([4, 1, 3, 2], 0.5)).toBe(2)
    expect(percentile([4, 1, 3, 2], 1)).toBe(4)
    expect(percentile([], 0.5)).toBe(null)
    expect([seconds(234), seconds(1840), seconds(null)]).toEqual(['230 ms', '1.8 s', '–'])
    expect([feel({ open: 900, failed: 0 }), feel({ open: 3000, failed: 0 }), feel({ open: 900, failed: 1 })]).toEqual(['quick', 'ok', 'slow'])
  })
  it('only ever reads, and counts every request', async () => {
    const calls = []
    vi.stubGlobal('fetch', vi.fn(async (url, options) => { calls.push(options.method || 'GET'); return answer(url.includes('lifts') ? [{ exerciseId: 'a' }] : []) }))
    const { rows, stopped } = await runSpeedTest({ base: 'https://x', token: 't', people: [1, 3], pause: 1 })
    expect(new Set(calls)).toEqual(new Set(['GET']))
    expect(rows.map((r) => [r.people, r.requests, r.failed])).toEqual([[1, openPaths().length + 5, 0], [3, 3 * (openPaths().length + 5), 0]])
    expect(stopped).toBe(false)
    expect(asText({ wakeMs: 100, rows, stopped })).toContain('3 people: Today opens in')
  })
  it('stops before more people when the server struggles', async () => {
    let n = 0
    vi.stubGlobal('fetch', vi.fn(async (url) => (url.includes('health') || ++n < 16 ? answer([]) : answer({}, 503))))
    const { rows, stopped } = await runSpeedTest({ base: 'https://x', token: 't', people: [1, 10, 20], pause: 1 })
    expect(rows).toHaveLength(1)
    expect(stopped).toBe(true)
  })
  it('asks to sign in when the account is signed out', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url) => (url.includes('health') ? answer({}) : answer({}, 401))))
    await expect(runSpeedTest({ base: 'https://x', token: '', people: [1], pause: 1 })).rejects.toThrow('Sign in')
  })
})
