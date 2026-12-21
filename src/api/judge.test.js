import { describe, expect, it } from 'vitest'
import { judgeTop, topSetOf, weightKey } from './math'

const j = (w0, r0, w1, r1, history) => judgeTop({ weightKg: w0, reps: r0 }, { weightKg: w1, reps: r1 }, history)

describe('judgeTop (same rules as ProgressJudge)', () => {
  it('counts clean reps at the same weight', () => {
    expect(j(35, 10, 35, 12)).toBe('UP')
    expect(j(35, 10, 35, 9)).toBe('SAME')
    expect(j(35, 10, 35, 8)).toBe('DOWN')
  })
  it('heavier with as many reps is progress; lighter with fewer is a slip', () => {
    expect(j(80, 5, 85, 5)).toBe('UP')
    expect(j(40, 8, 35, 7)).toBe('DOWN')
  })
  it('lighter for more reps uses the band', () => {
    expect(j(40, 7, 35, 12)).toBe('SAME')
    expect(j(40, 7, 35, 10)).toBe('DOWN')
  })
  it('compares with the last time at the same weight', () => {
    expect(j(40, 7, 35, 12, new Map([[weightKey(35), 10]]))).toBe('UP')
  })
  it('does not use the estimate above 12 reps', () => {
    expect(j(20, 20, 25, 14)).toBe('SAME')
  })
  it('picks the heaviest set, most reps at it', () => {
    expect(topSetOf([{ weightKg: 35, reps: 12 }, { weightKg: 40, reps: 7 }, { weightKg: 40, reps: 6 }])).toEqual({ weightKg: 40, reps: 7 })
  })
})
