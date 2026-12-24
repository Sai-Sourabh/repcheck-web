import { describe, expect, it } from 'vitest'
import { hoursMinutes, sleepBand, sleepScore } from './sleep'

describe('sleep score (mirrors the backend)', () => {
  it('matches the backend numbers', () => {
    expect(sleepScore(450, 20, 180)).toBe(100)
    expect(sleepScore(390, 30, 140)).toBe(85)
    expect(sleepScore(360, 30, 120)).toBe(72)
    expect(sleepScore(300, 60, 80)).toBe(37)
    expect(sleepScore(450, 20, null)).toBe(90)
    expect(sleepScore(660, 20, 260)).toBe(80)
    expect([85, 72, 37].map(sleepBand)).toEqual(['GOOD', 'OKAY', 'BAD'])
    expect(hoursMinutes(452)).toBe('7h 32m')
  })
})
