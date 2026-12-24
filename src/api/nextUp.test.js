import { describe, expect, it } from 'vitest'
import { nextUp, weekLine } from './nextUp'

const TRAINS = { 'Chest & Triceps': ['CHEST', 'TRICEPS'], 'Back & Biceps': ['BACK', 'BICEPS'], 'Shoulders & Quads': ['SHOULDERS', 'QUADS'], 'Shoulders & Hamstrings': ['SHOULDERS', 'HAMSTRINGS'] }
const plan = (names) => ({ id: names.join(), name: 'Plan', days: names.map((name) => ({ name, exercises: (TRAINS[name] || []).map((muscleGroup) => ({ muscleGroup, targetSets: 3 })) })) })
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
    const sessions = ['Upper A', 'Lower A', 'Upper B', 'Lower B'].map((name, i) => ({ name, sessionDate: `2026-12-0${4 + i}` }))
    expect(nextUp({ plans: [UL4], sessions, today: WED }).day.name).toBe('Upper A')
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

describe('swapping days in a 6-day plan', () => {
  const NAMES = ['Chest & Triceps', 'Back & Biceps', 'Shoulders & Quads', 'Chest & Triceps', 'Back & Biceps', 'Shoulders & Hamstrings']
  const SAI6 = plan(NAMES)
  const on = (i) => `2026-12-${21 + i}` // Mon 21 Dec 2026 = 0
  const ask = (sessions, i) => nextUp({ plans: [SAI6], sessions, today: on(i) })
  const did = (...names) => names.map((name, i) => name && { name, sessionDate: on(i) }).filter(Boolean)

  it('shoulders on Monday puts chest on Wednesday', () => {
    const r = ask(did('Shoulders & Quads', 'Back & Biceps'), 1)
    expect(r.status).toBe('done')
    expect(r.when).toBe('Tomorrow')
    expect(r.day.name).toBe('Chest & Triceps')
    expect(ask(did('Shoulders & Quads', 'Back & Biceps'), 2)).toMatchObject({ status: 'today', missed: [], day: { name: 'Chest & Triceps' } })
  })
  it('then never the same workout two days running, and the week still adds up', () => {
    const week = ['Shoulders & Quads', 'Back & Biceps']
    while (week.length < 6) week.push(ask(did(...week), week.length).day.name)
    expect(week).toEqual(['Shoulders & Quads', 'Back & Biceps', 'Chest & Triceps', 'Shoulders & Hamstrings', 'Back & Biceps', 'Chest & Triceps'])
  })
  it('after legs, back and chest comes legs, trained 3 days before, not back from the day before yesterday', () => {
    const r = ask(did('Shoulders & Quads', 'Back & Biceps', 'Chest & Triceps'), 2)
    expect(r).toMatchObject({ status: 'done', when: 'Tomorrow', day: { name: 'Shoulders & Hamstrings' }, missed: [] })
    // Next day, before and after training it.
    expect(ask(did('Shoulders & Quads', 'Back & Biceps', 'Chest & Triceps'), 3)).toMatchObject({ status: 'today', day: { name: 'Shoulders & Hamstrings' } })
    expect(ask(did('Shoulders & Quads', 'Back & Biceps', 'Chest & Triceps', 'Shoulders & Hamstrings'), 3).day.name).toBe('Back & Biceps')
  })
  it('no workout comes back sooner than the plan has it, whichever two of the first three trade places', () => {
    const rest = (...first) => { const week = [...first]; while (week.length < 6) week.push(ask(did(...week), week.length).day.name); return week.map((w) => (w.startsWith('Shoulders') ? 'S' : w[0])).join('') }
    const [chest, back, quads] = NAMES
    expect(rest(chest, back, quads)).toBe('CBSCBS')
    expect(rest(quads, back, chest)).toBe('SBCSBC')
    expect(rest(chest, quads, back)).toBe('CSBCSB')
    expect(rest(back, chest, quads)).toBe('BCSBCS')
  })
  it('Monday missed and chest on Tuesday: chest is not up again on Thursday', () => {
    const week = [null, 'Chest & Triceps']
    while (week.length < 6) week.push(ask(did(...week), week.length).day.name)
    expect(week.slice(2)).toEqual(['Shoulders & Quads', 'Back & Biceps', 'Chest & Triceps', 'Shoulders & Hamstrings'])
  })
  it('a skipped day moves nothing', () => {
    expect(ask(did('Chest & Triceps', null), 2)).toMatchObject({ missed: ['Back & Biceps'], day: { name: 'Shoulders & Quads' } })
    expect(ask(did(null, null, null), 3)).toMatchObject({ day: { name: 'Chest & Triceps' } })
  })
  it('making up a missed day leaves the rest of the week alone', () => {
    const r = ask(did(null, 'Chest & Triceps'), 2)
    expect(r.day.name).toBe('Shoulders & Quads')
    expect(r.missed).toEqual(['Back & Biceps'])
  })
  it('next week starts from the plan again', () => {
    const all = did('Shoulders & Quads', 'Back & Biceps', 'Chest & Triceps', 'Back & Biceps', 'Chest & Triceps', 'Shoulders & Hamstrings')
    expect(ask(all, 6)).toMatchObject({ status: 'rest', when: 'Tomorrow', dayIndex: 0 })
    expect(nextUp({ plans: [SAI6], sessions: all, today: '2026-12-28' })).toMatchObject({ status: 'today', dayIndex: 0, missed: [] })
  })
  it('a plan with the same workout back to back keeps it', () => {
    const p = plan(['Legs', 'Legs', 'Chest', 'Back', 'Arms', 'Core'])
    expect(nextUp({ plans: [p], sessions: did('Legs'), today: on(0) }).day.name).toBe('Legs')
  })
  it('whatever is swapped, every plan day is done once when no day is skipped', () => {
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const count = (list) => [...list].sort().join('|')
    for (let run = 0; run < 3000; run++) {
      const week = []
      for (let i = 0; i < 6; i++) {
        const left = [...NAMES]
        for (const w of week) left.splice(left.indexOf(w), 1)
        const r = ask(did(...week), i)
        expect(left).toContain(r.day.name)
        expect(r.missed).toEqual([])
        expect(r.day).toBe(SAI6.days[r.dayIndex])
        week.push(random() < 0.4 ? left[Math.floor(random() * left.length)] : r.day.name)
      }
      expect(count(week)).toBe(count(NAMES))
    }
  })
  it('with skips and free workouts too, it always answers with a plan day', () => {
    let seed = 11
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let run = 0; run < 3000; run++) {
      const week = Array.from({ length: 7 }, () => (random() < 0.3 ? null : random() < 0.15 ? 'Workout' : NAMES[Math.floor(random() * 6)]))
      const i = Math.floor(random() * 7)
      const r = ask(did(...week.slice(0, i + (random() < 0.5 ? 1 : 0))), i)
      expect(r.day).toBe(SAI6.days[r.dayIndex])
      expect([...r.schedule].sort()).toEqual([0, 1, 2, 3, 4, 5])
    }
  })
})
