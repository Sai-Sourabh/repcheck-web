import { describe, expect, it } from 'vitest'
import { isLegDay, legDaysIn, legNudge, setsIn, splitVerdict, tooEarly, upperLower, weekday } from './legBalance'

const block = (muscleGroup, n) => ({ muscleGroup, sets: Array.from({ length: n }, () => ({})) })

describe('legBalance', () => {
  it('splits two weeks of sets into upper and lower', () => {
    const r = upperLower({ muscles: [
      { muscleGroup: 'CHEST', totalSets: 10, previousWeekSets: 8 },
      { muscleGroup: 'QUADS', totalSets: 4, previousWeekSets: 2 },
    ] })
    expect(r).toMatchObject({ upperSets: 18, lowerSets: 6, upperPct: 75, lowerPct: 25 })
  })
  it('handles no data', () => {
    expect(upperLower(null)).toMatchObject({ upperPct: 0, lowerPct: 0, total: 0 })
  })
  it('reads a line of the workout list the same as the whole workout', () => {
    const whole = { sessionDate: '2026-12-21', exercises: [block('QUADS', 6), block('CHEST', 2), block('QUADS', 1)] }
    const line = { sessionDate: '2026-12-21', setsByMuscle: { QUADS: 7, CHEST: 2 } }
    expect(isLegDay(line)).toBe(isLegDay(whole))
    expect(legDaysIn([line], '2026-12-21')).toBe(1)
    expect(setsIn([line], '2026-12-21')).toEqual(setsIn([whole], '2026-12-21'))
    expect(isLegDay({ setsByMuscle: {} })).toBe(false)
  })
  it('counts a workout as a leg day when most sets are lower body', () => {
    expect(isLegDay({ exercises: [block('QUADS', 6), block('ABS', 3)] })).toBe(true)
    expect(isLegDay({ exercises: [block('QUADS', 3), block('CHEST', 6)] })).toBe(false)
    expect(isLegDay({ exercises: [] })).toBe(false)
  })
  it('counts leg days inside the week only', () => {
    const w = (sessionDate) => ({ sessionDate, exercises: [block('HAMSTRINGS', 5)] })
    expect(legDaysIn([w('2026-12-14'), w('2026-12-20'), w('2026-12-21'), null], '2026-12-14')).toBe(2)
  })
  it('knows weekdays', () => {
    expect(weekday('2026-12-14')).toBe(1)
    expect(weekday('2026-12-20')).toBe(7)
  })
  it('nudges from Thursday with none, Friday with one, never when done', () => {
    expect(legNudge({ legDays: 0, goal: 2, date: '2026-12-16' })).toBe(false) // Wed
    expect(legNudge({ legDays: 0, goal: 2, date: '2026-12-17' })).toBe(true) // Thu
    expect(legNudge({ legDays: 1, goal: 2, date: '2026-12-17' })).toBe(false)
    expect(legNudge({ legDays: 1, goal: 2, date: '2026-12-18' })).toBe(true) // Fri
    expect(legNudge({ legDays: 2, goal: 2, date: '2026-12-20' })).toBe(false)
  })
})

describe('the split', () => {
  const at = (upperPct, early) => splitVerdict({ upperPct, total: 20 }, early)
  it('is good from 55 to 67% upper', () => {
    for (const pct of [55, 60, 67]) expect(at(pct)).toEqual({ title: 'A good split', upper: 'green', lower: 'green' })
  })
  it('goes yellow, then red, on the short half', () => {
    expect(at(70)).toMatchObject({ title: 'Legs are a bit short', lower: 'yellow' })
    expect(at(74)).toMatchObject({ title: 'Legs need more sets', lower: 'red' })
    expect(at(50)).toMatchObject({ upper: 'yellow', lower: 'plain' })
    expect(at(40)).toMatchObject({ title: 'Upper body needs more sets', upper: 'red' })
  })
  it('does not judge an empty log, or a fresh start before Thursday', () => {
    expect(splitVerdict({ upperPct: 0, total: 0 }).lower).toBe('plain')
    expect(at(100, true).title).toBe('Too early to tell')
    const none = { upper: 0, lower: 0 }
    expect([tooEarly(none, '2026-12-22'), tooEarly(none, '2026-12-24'), tooEarly({ upper: 9, lower: 0 }, '2026-12-22')]).toEqual([true, false, false])
  })
  it('counts logged sets per half inside the week only', () => {
    const w = (sessionDate, muscleGroup, n) => ({ sessionDate, exercises: [{ muscleGroup, sets: Array(n).fill({}) }] })
    expect(setsIn([w('2026-12-21', 'CHEST', 5), w('2026-12-22', 'GLUTES', 3), w('2026-12-20', 'BACK', 9)], '2026-12-21')).toEqual({ upper: 5, lower: 3 })
  })
})
