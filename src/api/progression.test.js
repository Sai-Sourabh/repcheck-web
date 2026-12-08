import { describe, expect, it } from 'vitest'
import { nextTarget, repRange, weightStep } from './progression'

const s = (weightKg, reps, extra = {}) => ({ weightKg, reps, ...extra })

describe('beat this: double progression', () => {
  it('adds a rep on the first set below the top of the range', () => {
    const t = nextTarget([s(40, 12), s(40, 11), s(40, 10)], { targetReps: 12 })
    expect(t.kind).toBe('rep')
    expect(t.headline).toBe('40 kg × 12, 12, 10')
    expect(t.sets.map((x) => x.reps)).toEqual([12, 12, 10])
  })
  it('adds weight once every set reaches the top, and drops to the bottom of the range', () => {
    const t = nextTarget([s(40, 12), s(40, 12), s(40, 12)], { targetReps: 12 })
    expect(t.kind).toBe('weight')
    expect(t.headline).toBe('42.5 kg × 8')
    expect(t.sets).toEqual([0, 1, 2].map(() => ({ weightKg: 42.5, reps: 8, holdSeconds: null })))
  })
  it('shows one number when every set matches', () => {
    expect(nextTarget([s(50, 9), s(50, 10)], { targetReps: 10 }).headline).toBe('50 kg × 10')
  })
  it('only counts clean reps', () => {
    expect(nextTarget([s(40, 12, { cleanReps: 10 }), s(40, 12), s(40, 12)], { targetReps: 12 }).kind).toBe('rep')
  })
  it('uses smaller jumps on light weights', () => {
    expect(weightStep(10)).toBe(2)
    expect(weightStep(5)).toBe(1)
    expect(nextTarget([s(10, 12), s(10, 12)]).headline).toBe('12 kg × 8')
  })
  it('bodyweight: one more rep on the weakest set', () => {
    const t = nextTarget([s(0, 10), s(0, 8)])
    expect(t.headline).toBe('9 reps')
    expect(t.detail).toContain('set 2')
  })
  it('holds: five seconds longer', () => {
    expect(nextTarget([s(0, 1, { holdSeconds: 30 })]).headline).toBe('35 s hold')
  })
  it('nothing the first time', () => {
    expect(nextTarget([])).toBeNull()
  })
  it('free workouts use 8 to 12', () => {
    expect(repRange()).toEqual({ lower: 8, upper: 12 })
    expect(repRange(6)).toEqual({ lower: 3, upper: 6 })
  })
})
