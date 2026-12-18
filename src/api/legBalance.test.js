import { describe, expect, it } from 'vitest'
import { isLegDay, legDaysIn, legNudge, upperLower, weekday } from './legBalance'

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
