import { describe, expect, it } from 'vitest'
import { liftedLike } from './liftedLike'

describe('liftedLike', () => {
  it('picks the biggest thing the volume covers', () => {
    expect(liftedLike(7560)).toBe('≈ 1.3 elephants')
    expect(liftedLike(3970)).toBe('≈ 2.6 cars')
    expect(liftedLike(1500)).toBe('≈ 1 car')
    expect(liftedLike(15400)).toBe('≈ 1.3 buses')
  })
  it('handles tiny and empty sessions', () => {
    expect(liftedLike(40)).toBe('≈ 0.4 fridge')
    expect(liftedLike(0)).toBe(null)
  })
})
