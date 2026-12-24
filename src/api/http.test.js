import { afterEach, describe, expect, it, vi } from 'vitest'

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} })
const { httpApi } = await import('./http')

const reply = (status, body) => Promise.resolve({ status, ok: status < 400, json: () => Promise.resolve(body) })

describe('waiting out a sleeping server', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

  it('retries 502/503 until the server answers, even for a save', async () => {
    vi.useFakeTimers()
    const fetch = vi.fn()
      .mockReturnValueOnce(reply(503, null))
      .mockReturnValueOnce(reply(502, null))
      .mockReturnValueOnce(reply(201, { id: 'w1' }))
    vi.stubGlobal('fetch', fetch)
    const saving = httpApi.createWorkout({ sets: [] })
    await vi.runAllTimersAsync()
    await expect(saving).resolves.toEqual({ id: 'w1' })
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it('retries a dropped connection for reads but not for writes', async () => {
    vi.useFakeTimers()
    const read = vi.fn().mockRejectedValueOnce(new TypeError('network')).mockReturnValueOnce(reply(200, []))
    vi.stubGlobal('fetch', read)
    const listing = httpApi.listExercises()
    await vi.runAllTimersAsync()
    await expect(listing).resolves.toEqual([])

    const write = vi.fn().mockRejectedValue(new TypeError('network'))
    vi.stubGlobal('fetch', write)
    await expect(httpApi.createWorkout({ sets: [] })).rejects.toThrow('Cannot reach the server')
    expect(write).toHaveBeenCalledTimes(1)
  })

  it('does not retry real errors', async () => {
    const fetch = vi.fn().mockReturnValue(reply(400, { message: 'Bad set' }))
    vi.stubGlobal('fetch', fetch)
    await expect(httpApi.createWorkout({ sets: [] })).rejects.toThrow('Bad set')
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})

describe('answers asked for in the same moment', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })
  const paths = (fetch) => fetch.mock.calls.map(([url]) => url)

  it('go as one request, each to whoever asked', async () => {
    const fetch = vi.fn().mockReturnValue(reply(200, { me: { id: 'u' }, lifts: [1], previous: [{ exerciseId: 'a' }] }))
    vi.stubGlobal('fetch', fetch)
    const [me, lifts, again, last] = await Promise.all([httpApi.me(), httpApi.lifts(), httpApi.lifts(), httpApi.previous(['a', 'b'])])
    expect([me, lifts, again, last]).toEqual([{ id: 'u' }, [1], [1], [{ exerciseId: 'a' }]])
    expect(paths(fetch)).toEqual(['/api/home?parts=me%2Clifts%2Cprevious&exerciseIds=a%2Cb'])
  })
  it('a single one keeps its own address, and so do pages and other ranges', async () => {
    const fetch = vi.fn().mockReturnValue(reply(200, []))
    vi.stubGlobal('fetch', fetch)
    await httpApi.lifts()
    await Promise.all([httpApi.listWorkouts(1, 15), httpApi.sleep(371)])
    expect(paths(fetch)).toEqual(['/api/analytics/lifts', '/api/workouts?page=1&size=15', '/api/sleep?days=371'])
  })
  it('asks again for what another list of exercises needs, or what was left out', async () => {
    const fetch = vi.fn((url) => reply(200, url.includes('/home') ? { previous: ['first'], me: 1 } : [url]))
    vi.stubGlobal('fetch', fetch)
    const [one, two, , lifts] = await Promise.all([httpApi.previous(['a']), httpApi.previous(['b']), httpApi.me(), httpApi.lifts()])
    expect([one, two, lifts]).toEqual([['first'], ['/api/workouts/previous?exerciseIds=b'], ['/api/analytics/lifts']])
  })
  it('one broken part does not take the rest down', async () => {
    const fetch = vi.fn((url) => (url.includes('/home') || url.includes('streaks') ? reply(500, { message: 'Broken' }) : reply(200, 'fine')))
    vi.stubGlobal('fetch', fetch)
    const [me, streaks] = await Promise.allSettled([httpApi.me(), httpApi.streaks()])
    expect([me.value, streaks.reason.message]).toEqual(['fine', 'Broken'])
  })
  it('signed out or offline fails once, not a dozen times', async () => {
    const fetch = vi.fn().mockReturnValue(reply(401, { message: 'Sign in to continue' }))
    vi.stubGlobal('fetch', fetch)
    const all = await Promise.allSettled([httpApi.me(), httpApi.lifts(), httpApi.streaks()])
    expect(all.every((r) => r.status === 'rejected')).toBe(true)
    expect(fetch).toHaveBeenCalledTimes(1)
  })
  it('an older server is asked the old way', async () => {
    const fetch = vi.fn((url) => (url.includes('/home') ? reply(404, {}) : reply(200, 'old')))
    vi.stubGlobal('fetch', fetch)
    expect(await Promise.all([httpApi.me(), httpApi.lifts()])).toEqual(['old', 'old'])
    expect(await Promise.all([httpApi.me(), httpApi.lifts()])).toEqual(['old', 'old'])
    expect(paths(fetch).filter((u) => u.includes('/home'))).toHaveLength(1)
  })
})
