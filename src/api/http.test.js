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
