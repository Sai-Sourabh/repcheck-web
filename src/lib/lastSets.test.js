import { beforeEach, describe, expect, it, vi } from 'vitest'
import { onlineManager, QueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { CATALOG } from '../api/catalog'
import { hasWholeCatalog, lastSets, savedLastSets } from './lastSets'

const p = (exerciseId, weightKg) => ({ exerciseId, sets: [{ weightKg, reps: 8 }] })
let client
beforeEach(() => {
  vi.restoreAllMocks(); vi.useRealTimers(); onlineManager.setOnline(true)
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

it('knows when the saved exercise list misses one the app has', () => {
  const list = CATALOG.map(([name]) => ({ name }))
  expect(hasWholeCatalog([...list, { name: 'My own lift', custom: true }])).toBe(true)
  expect(hasWholeCatalog(list.filter((e) => e.name !== 'Weighted Chest Dip'))).toBe(false)
  expect(hasWholeCatalog(undefined)).toBe(false)
})

describe('last time’s sets', () => {
  it('uses the newest saved answer for each exercise', () => {
    client.setQueryData(['previous', 'a,b'], [p('a', 80), p('b', 40)], { updatedAt: 1000 })
    client.setQueryData(['previous', 'a'], [p('a', 82.5)], { updatedAt: 2000 })
    expect(savedLastSets(client, ['b', 'a', 'c'])).toEqual([p('b', 40), p('a', 82.5)])
  })
  it('without signal it never asks the server', async () => {
    const ask = vi.spyOn(api, 'previous')
    client.setQueryData(['previous', 'a,b'], [p('a', 80), p('b', 40)])
    onlineManager.setOnline(false)
    expect(await lastSets(client, ['a'])).toEqual([p('a', 80)])
    expect(await lastSets(client, ['z'])).toEqual([])
    expect(ask).not.toHaveBeenCalled()
  })
  it('asks the server when it can, and falls back to the saved sets when that fails', async () => {
    client.setQueryData(['previous', 'a,b'], [p('a', 80), p('b', 40)])
    vi.spyOn(api, 'previous').mockResolvedValueOnce([p('a', 85)]).mockRejectedValueOnce(new Error('down'))
    expect(await lastSets(client, ['a'])).toEqual([p('a', 85)])
    expect(await lastSets(client, ['b'])).toEqual([p('b', 40)])
  })
  it('on a very weak signal it starts from the saved sets after 4 seconds, and waits when nothing is saved', async () => {
    vi.useFakeTimers()
    vi.spyOn(api, 'previous').mockImplementation(() => new Promise((resolve) => setTimeout(resolve, 60_000, [p('a', 90)])))
    client.setQueryData(['previous', 'a,b'], [p('a', 80)])
    const weak = lastSets(client, ['a']); await vi.advanceTimersByTimeAsync(4100)
    expect(await weak).toEqual([p('a', 80)])
    client.clear()
    const fresh = lastSets(client, ['a']); await vi.advanceTimersByTimeAsync(61_000)
    expect(await fresh).toEqual([p('a', 90)])
  })
})
