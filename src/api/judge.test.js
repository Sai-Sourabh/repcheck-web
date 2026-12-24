import { describe, expect, it } from 'vitest'
import { judgeTop, judgeTopV2, judgeTopV3, toppedOut, topSetOf, weightKey } from './math'
import { nextTarget } from './progression'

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

describe('judgeTopV2 (same rules as ProgressJudge.judgeV2)', () => {
  const v2 = (w0, r0, w1, r1, topped, history) => judgeTopV2({ weightKg: w0, reps: r0 }, { weightKg: w1, reps: r1 }, history, topped)
  it('never marks moving up after 12s as a slip from 6 reps', () => {
    expect(v2(50, 12, 52.5, 6, true)).toBe('SAME')
    expect(v2(50, 12, 52.5, 10, true)).toBe('SAME')
    expect(v2(50, 12, 52.5, 11, true)).toBe('UP')
    expect(v2(50, 13, 55, 12, true)).toBe('UP')
    expect(v2(50, 12, 52.5, 5, true)).toBe('DOWN')
    expect(v2(50, 12, 52.5, 6, false)).toBe('DOWN')
    const history = new Map([[weightKey(52.5), 8]])
    expect(v2(50, 12, 52.5, 6, true, history)).toBe('SAME')
    expect(v2(50, 12, 52.5, 9, true, history)).toBe('UP')
  })
  it('uses a 5% band above 12 reps', () => {
    expect(v2(50, 13, 55, 12, false)).toBe('UP')
    expect(v2(50, 13, 52.5, 12, false)).toBe('SAME')
    expect(v2(50, 13, 45, 15, false)).toBe('DOWN')
  })
  it('keeps the other rules', () => {
    expect(v2(35, 10, 35, 11, false)).toBe('UP')
    expect(v2(35, 12, 35, 11, true)).toBe('SAME')
    expect(v2(80, 5, 85, 5, false)).toBe('UP')
    expect(v2(40, 8, 35, 7, false)).toBe('DOWN')
    expect(v2(40, 7, 35, 12, false)).toBe('SAME')
    expect(v2(40, 7, 35, 10, false)).toBe('DOWN')
    expect(v2(40, 7, 35, 12, false, new Map([[weightKey(35), 10]]))).toBe('UP')
  })
  it("never punishes hitting the app's own target", () => {
    for (let w = 5; w <= 200; w += 2.5) {
      for (let r = 1; r <= 20; r++) {
        const last = [{ weightKg: w, reps: r }, { weightKg: w, reps: r }, { weightKg: w, reps: Math.max(1, r - 1) }]
        const top = topSetOf(nextTarget(last).sets)
        expect(judgeTopV3(topSetOf(last), top, null, toppedOut(last)), `${w} x ${r} -> ${top.weightKg} x ${top.reps}`).not.toBe('DOWN')
      }
    }
  })
})

describe('judgeTopV3 (same rules as ProgressJudge.judgeV3)', () => {
  const v3 = (w0, r0, w1, r1, history) => judgeTopV3({ weightKg: w0, reps: r0 }, { weightKg: w1, reps: r1 }, history, false)
  it('lowering one step from under 6 reps is a hold at worst', () => {
    expect(v3(20, 5, 17.5, 6)).toBe('SAME')
    expect(v3(10, 5, 8, 6)).toBe('SAME')
    expect(v3(20, 5, 17.5, 6, new Map([[weightKey(17.5), 9]]))).toBe('SAME')
    expect(v3(50, 5, 47.5, 9)).toBe('UP')
  })
  it('but not more than one step, fewer than 6 reps, or from 6 and up', () => {
    expect(v3(20, 5, 15, 6)).toBe('DOWN')
    expect(v3(20, 5, 17.5, 5)).toBe('DOWN')
    expect(v3(20, 8, 17.5, 8)).toBe('DOWN')
    expect(v3(20, 5, 20, 3)).toBe('DOWN')
  })
})
