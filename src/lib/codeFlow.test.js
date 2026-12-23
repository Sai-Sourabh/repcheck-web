import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearFlow, readFlow, saveFlow } from './codeFlow'

beforeEach(() => {
  const kept = new Map()
  vi.stubGlobal('localStorage', { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) })
})

describe('codeFlow', () => {
  it('survives the app being closed, until the code runs out', () => {
    saveFlow({ kind: 'signup', email: 'a@b.c', displayName: 'Sai', gender: 'MALE' }, 1000)
    expect(readFlow(1000 + 14 * 60_000)).toMatchObject({ kind: 'signup', email: 'a@b.c', displayName: 'Sai' })
    expect(readFlow(1000 + 15 * 60_000)).toBeNull()
  })
  it('never keeps the password', () => {
    saveFlow({ kind: 'signup', email: 'a@b.c', password: 'secret-pass' })
    expect(localStorage.getItem('repcheck-code')).not.toContain('secret-pass')
  })
  it('is gone once done, and without storage', () => {
    saveFlow({ kind: 'reset', email: 'a@b.c' }); clearFlow()
    expect(readFlow()).toBeNull()
    vi.stubGlobal('localStorage', undefined)
    expect(readFlow()).toBeNull()
    expect(() => saveFlow({ kind: 'reset', email: 'a@b.c' })).not.toThrow()
  })
})
