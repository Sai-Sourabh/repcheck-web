import { describe, expect, it } from 'vitest'
import { nextTarget, weightStep } from './progression'

const s = (weightKg, reps, extra = {}) => ({ weightKg, reps, ...extra })

describe('beat this: 6 to 12 reps', () => {
  it('adds a rep on every set under 12, set by set', () => {
    const t = nextTarget([s(10, 10), s(10, 10), s(10, 9)])
    expect(t.kind).toBe('rep')
    expect(t.headline).toBe('One more rep on every set')
    expect(t.rows).toEqual([
      { set: 1, text: '10 kg × 11', change: '+1 rep' },
      { set: 2, text: '10 kg × 11', change: '+1 rep' },
      { set: 3, text: '10 kg × 10', change: '+1 rep' },
    ])
    expect(t.last).toBe('10 kg × 10, 10, 9')
    expect(t.now).toBe('10 kg × 11, 11, 10')
  })
  it('groups mixed weights in one line', () => {
    expect(nextTarget([s(82.5, 6), s(82.5, 6), s(82.5, 5)]).now).toBe('82.5 kg × 6, 6 and 80 kg × 6')
  })
  it('leaves sets already at 12 alone', () => {
    const t = nextTarget([s(40, 12), s(40, 11), s(40, 10)])
    expect(t.headline).toBe('One more rep on sets 2 and 3')
    expect(t.rows[0].change).toBe('')
  })
  it('adds weight once every set hits 12, and starts again at 6', () => {
    const t = nextTarget([s(40, 12), s(40, 12), s(40, 12)])
    expect(t.kind).toBe('weight')
    expect(t.headline).toBe('Go up to 42.5 kg')
    expect(t.sets).toEqual([0, 1, 2].map(() => ({ weightKg: 42.5, reps: 6, holdSeconds: null })))
  })
  it('lowers the weight on sets under 6 reps', () => {
    const t = nextTarget([s(30, 7), s(30, 5), s(30, 4)])
    expect(t.kind).toBe('lower')
    expect(t.headline).toBe('Lower the weight on sets 2 and 3')
    expect(t.rows[1]).toEqual({ set: 2, text: '27.5 kg × 6', change: 'was 30 kg' })
    expect(t.rows[0].change).toBe('')
  })
  it('only counts clean reps', () => {
    expect(nextTarget([s(40, 12, { cleanReps: 10 }), s(40, 12)]).kind).toBe('rep')
    expect(nextTarget([s(40, 8, { cleanReps: 5 })]).kind).toBe('lower')
  })
  it('uses smaller jumps on light weights', () => {
    expect(weightStep(10)).toBe(2)
    expect(weightStep(5)).toBe(1)
    expect(nextTarget([s(10, 12), s(10, 12)]).headline).toBe('Go up to 12 kg')
  })
  it('bodyweight: one more rep on every set', () => {
    const t = nextTarget([s('', 10), s('', 7)])
    expect(t.rows.map((r) => r.text)).toEqual(['11 reps', '8 reps'])
  })
  it('holds: five seconds longer', () => {
    expect(nextTarget([s('', 1, { holdSeconds: 30 })]).rows[0]).toEqual({ set: 1, text: '35 s', change: '+5 s' })
  })
  it('nothing the first time', () => {
    expect(nextTarget([])).toBeNull()
  })
})
