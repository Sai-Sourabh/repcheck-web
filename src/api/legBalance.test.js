import { describe, expect, it } from 'vitest'
import { bodyTones, isLegDay, legDaysIn, legNudge, setsIn, upperLower, weekday, weeklyTarget } from './legBalance'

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

describe('body figure colours', () => {
  const target = { upper: 40, lower: 20 }
  const none = { upper: 0, lower: 0 }
  const tones = (thisWeek, lastWeek, date = '2026-12-22') => bodyTones({ thisWeek, lastWeek, target, date })
  it('stays natural while the week is in progress', () => {
    expect(tones({ upper: 10, lower: 0 }, { upper: 40, lower: 20 })).toEqual({ upper: 'plain', lower: 'plain' })
  })
  it('turns green once all of a half’s sets are in', () => {
    expect(tones({ upper: 40, lower: 15 }, { upper: 40, lower: 20 })).toEqual({ upper: 'green', lower: 'plain' })
    expect(tones({ upper: 41, lower: 20 }, none)).toEqual({ upper: 'green', lower: 'green' })
  })
  it('turns the neglected half red, either way round', () => {
    expect(tones({ upper: 12, lower: 0 }, { upper: 38, lower: 4 }).lower).toBe('red')
    expect(tones({ upper: 2, lower: 10 }, { upper: 4, lower: 20 }).upper).toBe('red')
  })
  it('does not judge a fresh start before Thursday', () => {
    expect(tones({ upper: 20, lower: 0 }, none, '2026-12-22').lower).toBe('plain')
    expect(tones({ upper: 20, lower: 0 }, none, '2026-12-24').lower).toBe('red')
  })
  it('takes the target from the plan, else from the growth minimums', () => {
    const plan = { days: [{ exercises: [{ muscleGroup: 'CHEST', targetSets: 4 }, { muscleGroup: 'QUADS', targetSets: 3 }] }] }
    expect(weeklyTarget(plan, [])).toEqual({ upper: 4, lower: 3 })
    expect(weeklyTarget(null, [{ muscleGroup: 'BACK', mev: 10 }, { muscleGroup: 'CALVES', mev: 8 }])).toEqual({ upper: 10, lower: 8 })
    const noLegs = { days: [{ exercises: [{ muscleGroup: 'CHEST', targetSets: 4 }] }] }
    expect(weeklyTarget(noLegs, [{ muscleGroup: 'CALVES', mev: 8 }])).toEqual({ upper: 4, lower: 8 })
  })
  it('counts logged sets per half inside the week only', () => {
    const w = (sessionDate, muscleGroup, n) => ({ sessionDate, exercises: [{ muscleGroup, sets: Array(n).fill({}) }] })
    expect(setsIn([w('2026-12-21', 'CHEST', 5), w('2026-12-22', 'GLUTES', 3), w('2026-12-20', 'BACK', 9)], '2026-12-21')).toEqual({ upper: 5, lower: 3 })
  })
})
