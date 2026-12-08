import { describe, expect, it } from 'vitest'
import { nextUp, weekLine } from './nextUp'

const plan = (names) => ({ id: names.join(), name: 'Plan', days: names.map((name) => ({ name, exercises: [] })) })
const PPL6 = plan(['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Legs 2'])
const UL4 = plan(['Upper A', 'Lower A', 'Upper B', 'Lower B'])
// Week of Mon 7 Dec 2026
const MON = '2026-12-07', TUE = '2026-12-08', WED = '2026-12-09', SUN = '2026-12-13'

describe('nextUp: 6-day plans follow the calendar', () => {
  it('shows the day scheduled for today, even after a skip', () => {
    const r = nextUp({ plans: [PPL6], sessions: [{ name: 'Chest', sessionDate: MON }], today: WED })
    expect(r.mode).toBe('calendar')
    expect(r.day.name).toBe('Legs')
    expect(r.missed).toEqual(['Back'])
  })
  it('Sunday is a rest day pointing at Monday', () => {
    const r = nextUp({ plans: [PPL6], sessions: [], today: SUN })
    expect(r.status).toBe('rest')
    expect(r.day.name).toBe('Chest')
    expect(r.when).toBe('Tomorrow')
  })
  it('after training today, points at tomorrow', () => {
    const r = nextUp({ plans: [PPL6], sessions: [{ name: 'Chest', sessionDate: MON }], today: MON })
    expect(r.status).toBe('done')
    expect(r.day.name).toBe('Back')
  })
})

describe('nextUp: 5-day-or-fewer plans follow their order', () => {
  it('a skipped workout comes up next', () => {
    const r = nextUp({ plans: [UL4], sessions: [{ name: 'Upper A', sessionDate: MON }], today: WED })
    expect(r.mode).toBe('order')
    expect(r.day.name).toBe('Lower A')
  })
  it('wraps around to day 1', () => {
    const r = nextUp({ plans: [UL4], sessions: [{ name: 'Lower B', sessionDate: TUE }], today: WED })
    expect(r.day.name).toBe('Upper A')
  })
  it('starts at day 1 with no history', () => {
    expect(nextUp({ plans: [UL4], sessions: [], today: WED }).day.name).toBe('Upper A')
  })
  it('counts spare days in the week', () => {
    const r = nextUp({ plans: [UL4], sessions: [{ name: 'Upper A', sessionDate: MON }], today: WED })
    expect(r.week).toMatchObject({ done: 1, target: 4, left: 3, daysLeft: 5, spare: 2 })
    expect(weekLine(r.week)).toBe('3 workouts left, 5 days left. 2 spare days.')
  })
})

it('follows the plan you last trained from', () => {
  const r = nextUp({ plans: [PPL6, UL4], sessions: [{ name: 'Upper A', sessionDate: MON }], today: TUE })
  expect(r.plan).toBe(UL4)
})

describe('plans with a day used twice', () => {
  const SAI6 = plan(['Chest & Triceps', 'Back & Biceps', 'Shoulders & Quads', 'Chest & Triceps', 'Back & Biceps', 'Shoulders & Hamstrings'])
  const ABAB = plan(['Upper', 'Lower', 'Upper', 'Arms'])
  it('6 days: Thursday is Chest & Triceps again', () => {
    const r = nextUp({ plans: [SAI6], sessions: [], today: '2026-12-10' })
    expect(r.day.name).toBe('Chest & Triceps')
    expect(r.dayIndex).toBe(3)
  })
  it('6 days: Monday chest does not count for Thursday', () => {
    const r = nextUp({ plans: [SAI6], sessions: [{ name: 'Chest & Triceps', sessionDate: MON }], today: '2026-12-11' })
    expect(r.missed).toEqual(['Back & Biceps', 'Shoulders & Quads', 'Chest & Triceps'])
  })
  it('order mode moves forward past a repeated name', () => {
    const sessions = [{ name: 'Upper', sessionDate: MON }, { name: 'Lower', sessionDate: TUE }, { name: 'Upper', sessionDate: WED }]
    expect(nextUp({ plans: [ABAB], sessions, today: '2026-12-10' }).day.name).toBe('Arms')
  })
})

describe('a workout that is not a plan day', () => {
  const SAI6 = plan(['Chest & Triceps', 'Back & Biceps', 'Shoulders & Quads', 'Chest & Triceps', 'Back & Biceps', 'Shoulders & Hamstrings'])
  it('6 days: an empty workout today counts as today, so tomorrow is next', () => {
    const r = nextUp({ plans: [SAI6], sessions: [{ name: 'Workout', sessionDate: TUE }], today: TUE })
    expect(r.status).toBe('done')
    expect(r.day.name).toBe('Shoulders & Quads')
    expect(r.when).toBe('Tomorrow')
  })
  it('order plans keep their place after a free workout', () => {
    const r = nextUp({ plans: [UL4], sessions: [{ name: 'Upper A', sessionDate: MON }, { name: 'Arms', sessionDate: TUE }], today: TUE })
    expect(r.status).toBe('done')
    expect(r.day.name).toBe('Lower A')
  })
})
