import { afterEach, describe, expect, it } from 'vitest'
import { setUnits } from '../units'
import { changeBetween, changeInFull, dotTone, groupLifts, heights, recentOf, topSet, trendOf } from './liftProgress'

const s = (weightKg, reps, deltaDirection = 'SAME', sessionDate = '2026-12-20') => topSet({ sessionDate, weightKg, reps, deltaDirection })

afterEach(() => setUnits({ unit: 'kg' }))

describe('where a lift stands', () => {
  it('compares the latest top set with the oldest of the six', () => {
    expect(trendOf([s(75, 6), s(80, 7, 'UP'), s(80, 5), s(82.5, 6, 'UP')])).toMatchObject({ dir: 'up', text: '+7.5 kg' })
    expect(trendOf([s(10, 14), s(10, 14), s(10, 12)])).toMatchObject({ dir: 'down', text: '−2 reps' })
    expect(trendOf([s(26, 9), s(26, 8), s(26, 9)])).toMatchObject({ dir: 'same', text: 'Same' })
  })
  it('one session is a first log', () => expect(trendOf([s(50, 10, 'NEW')])).toMatchObject({ dir: 'new', text: 'First log' }))
  it('adding weight after topping out the reps is up, though the estimate drops', () => {
    expect(trendOf([s(80, 12, 'UP'), s(82.5, 8, 'UP')])).toMatchObject({ dir: 'up', text: '+2.5 kg' })
  })
  it('says it in reps when the weight moved the other way', () => {
    expect(trendOf([s(80, 5), s(75, 10, 'UP')])).toMatchObject({ dir: 'up', text: '+5 reps' })
    expect(trendOf([s(80, 10), s(85, 4)])).toMatchObject({ dir: 'down', text: '−6 reps' })
  })
  it('going lighter for more reps follows the stronger set', () => {
    expect(trendOf([s(55, 10), s(50, 12)])).toMatchObject({ dir: 'down', text: '−5 kg' })
    expect(trendOf([s(82.5, 5), s(80, 6)])).toMatchObject({ dir: 'same', text: 'About even' })
    expect(trendOf([s(82.5, 5), s(80, 9, 'UP')])).toMatchObject({ dir: 'up', text: '+4 reps' })
  })
  it('bodyweight goes by reps, and a plate added counts', () => {
    expect(trendOf([s(0, 8), s(0, 10, 'UP')])).toMatchObject({ dir: 'up', text: '+2 reps' })
    expect(trendOf([s(0, 10), s(10, 8, 'UP')])).toMatchObject({ dir: 'up', text: '+10 kg' })
  })
  it('a longer hold with the same reps goes by the verdict', () => {
    expect(trendOf([s(0, 1), s(0, 1, 'UP')])).toMatchObject({ dir: 'up', text: 'New best' })
    expect(trendOf([s(0, 1), s(0, 1)])).toMatchObject({ dir: 'same' })
  })
  it('says both when weight was traded for reps, and there is room', () => {
    expect(changeInFull(s(50, 12), s(55, 10))).toBe('−5 kg, +2 reps')
    expect(changeInFull(s(82.5, 8), s(80, 6))).toBe('+2.5 kg')
    expect(changeInFull(s(80, 6), s(80, 6))).toBe('Same')
  })
  it('speaks pounds', () => {
    setUnits({ unit: 'lbs' })
    expect(changeBetween(s(62.37, 8), s(60.1, 8))).toBe('+5 lbs')
  })
})

describe('the graph', () => {
  it('a heavier set is always higher, then more reps', () => {
    const [a, b, c, d] = heights([s(80, 12), s(82.5, 6), s(82.5, 7), s(80, 11)])
    expect(b).toBeGreaterThan(a); expect(c).toBeGreaterThan(b); expect(d).toBeLessThan(a)
    expect(Math.max(a, b, c, d)).toBeCloseTo(1); expect(Math.min(a, b, c, d)).toBeCloseTo(0)
  })
  it('never draws a new best as a drop', () => {
    const [a, b] = heights([s(82.5, 5), s(80, 9, 'UP')])
    expect(b).toBeGreaterThan(a)
    const [c, d] = heights([s(80, 12), s(82.5, 8, 'UP')])
    expect(d).toBeGreaterThan(c)
    const [e, f] = heights([s(82.5, 5), s(80, 6)]) // about even: close to flat
    expect(Math.abs(e - f)).toBeLessThan(0.1)
  })
  it('stays in the middle when nothing changed, and one rep is a small step', () => {
    expect(heights([s(26, 9), s(26, 9)])).toEqual([0.5, 0.5])
    const [a, b] = heights([s(10, 14), s(10, 13)])
    expect(a - b).toBeCloseTo(0.25)
  })
  it('green is a new best, red only the latest of a lift that is down', () => {
    const six = [s(10, 14, 'UP'), s(10, 13), s(10, 12)]
    expect(six.map((_, i) => dotTone(six, i, 'down'))).toEqual(['up', 'plain', 'down'])
    expect(dotTone(six, 2, 'up')).toBe('plain')
  })
})

describe('the list', () => {
  const lift = (exerciseId, sessionDate, recent) => ({ exerciseId, sessionDate, bestWeightKg: 1, bestReps: 1, recent })
  const r = (weightKg, reps) => ({ sessionDate: '2026-12-01', weightKg, reps, deltaDirection: 'SAME' })
  it('puts every lift in one group, the biggest move first', () => {
    const g = groupLifts([
      lift('a', '2026-12-20', [r(50, 8), r(52.5, 8)]), lift('b', '2026-12-20', [r(50, 8), r(60, 8)]),
      lift('c', '2026-12-20', [r(50, 8)]), lift('d', '2026-10-01', [r(50, 8), r(40, 8)]), lift('e', '2026-12-20', [r(50, 8), r(50, 6)]),
    ], '2026-12-23')
    expect(g.up.map((x) => x.lift.exerciseId)).toEqual(['b', 'a'])
    expect([g.new, g.stale, g.down, g.same].map((x) => x.length)).toEqual([1, 1, 1, 0])
  })
  it('an answer without recent sessions still shows the lift', () => {
    expect(recentOf({ sessionDate: '2026-12-20', bestWeightKg: 60, bestReps: 8, deltaDirection: 'UP' })).toEqual([{ date: '2026-12-20', verdict: 'UP', kg: 60, reps: 8 }])
  })
})
