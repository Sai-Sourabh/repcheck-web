import { describe, expect, it } from 'vitest'
import { readExercise, shownSets } from './logger'

const empty = (n) => Array.from({ length: n }, () => ({ weightKg: '', reps: '', cleanReps: '', holdSeconds: '', done: false }))
const did = (weightKg, reps) => ({ weightKg: String(weightKg), reps: String(reps), cleanReps: '', holdSeconds: '', done: true })
const line = (sets) => sets.map((s) => `${s.weightKg || '-'}x${s.reps}`).join(' ')
const last = (...sets) => ({ sessionDate: '2026-12-21', sets: sets.map(([weightKg, reps]) => ({ weightKg, reps, cleanReps: null })) })
const bench = { name: 'Barbell Bench Press', equipment: 'BARBELL' }
const show = (sets, previous, exercise = bench) => line(readExercise({ sets }, exercise, previous).shown)

describe('what the sets after this one show', () => {
  it('starts with the target, set by set', () => {
    expect(show(empty(3), last([30, 9], [30, 9], [30, 8]))).toBe('30x10 30x10 30x9')
  })
  it('35 on a set planned at 30 makes the rest 35 too', () => {
    const before = last([30, 9], [30, 9], [30, 8])
    expect(show([did(35, 7), ...empty(2)], before)).toBe('35x7 35x7 35x7')
    expect(show([did(35, 7), did(35, 6), ...empty(1)], before)).toBe('35x7 35x6 35x6')
  })
  it('the same goes for going lighter', () => {
    expect(show([did(25, 14), ...empty(2)], last([30, 9], [30, 9], [30, 8]))).toBe('25x14 25x14 25x14')
  })
  it('at the planned weight the plan stands, whatever the reps', () => {
    expect(show([did(82.5, 5), ...empty(3)], last([82.5, 6], [82.5, 6], [82.5, 6], [82.5, 5]))).toBe('82.5x5 82.5x6 82.5x6 80x6')
  })
  it('back at the planned weight, the rest follow back', () => {
    expect(show([did(35, 7), did(30, 9), ...empty(1)], last([30, 9], [30, 9], [30, 8]))).toBe('35x7 30x9 30x9')
  })
  it('leaves a set alone once its weight is typed', () => {
    const sets = [did(35, 7), ...empty(2)]
    sets[1].weightKg = '40'
    expect(show(sets, last([30, 9], [30, 9], [30, 8]))).toBe('35x7 40x7 35x7')
  })
  it('only counts once the set is done', () => {
    const sets = empty(3)
    sets[0].weightKg = '35'
    expect(show(sets, last([30, 9], [30, 9], [30, 8]))).toBe('35x10 30x10 30x9')
  })
  it('the first time, sets follow the first one', () => {
    expect(show(empty(3), undefined)).toBe('-x10 -x10 -x10')
    expect(show([did(60, 8), ...empty(2)], undefined)).toBe('60x8 60x8 60x8')
    const planned = empty(3).map((s) => ({ ...s, reps: '12' }))
    planned[0] = did(60, 8)
    expect(show(planned, undefined)).toBe('60x8 60x12 60x12')
  })
  it('plates added to a bodyweight lift carry down', () => {
    const pull = { name: 'Pull Up', equipment: 'BODYWEIGHT' }
    expect(show(empty(2), last([0, 9], [0, 8]), pull)).toBe('-x10 -x9')
    expect(show([did(5, 8), ...empty(1)], last([0, 9], [0, 8]), pull)).toBe('5x8 5x8')
  })
  it('does not carry across grips', () => {
    const sets = [did(65, 8), ...empty(1)]
    expect(line(shownSets(sets, [{ weightKg: 60, reps: 10 }, { weightKg: 50, reps: 11 }], ['wide', 'close']))).toBe('65x8 50x11')
  })
})
