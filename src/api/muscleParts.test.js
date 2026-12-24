import { describe, expect, it } from 'vitest'
import { partNote, partOf, plannedRest, shoulderNote } from './muscleParts'

describe('muscle parts', () => {
  it('names parts and notes gaps', () => {
    expect(partOf('BACK', 'Lat Pulldown')).toBe('LATS')
    expect(partNote('CHEST', 8, { MAIN: 8 })).toBe('Upper chest needs incline work')
    expect(partNote('CHEST', 2, { MAIN: 2 })).toBeNull()
    expect(shoulderNote({ FRONT: 6, SIDE: 2, REAR: 6 })).toBe('Side delts need more direct work')
  })
  it('counts sets still planned this week', () => {
    const plan = { days: [
      { name: 'Push', exercises: [{ muscleGroup: 'CHEST', targetSets: 4 }] },
      { name: 'Pull', exercises: [{ muscleGroup: 'BACK', targetSets: 4 }] },
      { name: 'Legs', exercises: [] },
      { name: 'Shoulders', exercises: [{ muscleGroup: 'SHOULDERS', targetSets: 6 }] },
      { name: 'A', exercises: [] }, { name: 'B', exercises: [] },
    ] }
    // Monday 2026-12-21, today's workout done: Thursday still to come
    const next = { plan, mode: 'calendar', status: 'done', dayIndex: 1, week: { left: 5 } }
    const rest = plannedRest(next, '2026-12-21')
    expect(rest.SHOULDERS).toEqual({ sets: 6, days: ['Thu'] })
    expect(rest.CHEST).toBeUndefined()
  })
})
