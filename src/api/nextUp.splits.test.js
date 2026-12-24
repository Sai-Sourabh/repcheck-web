import { describe, expect, it } from 'vitest'
import { addDays } from './math'
import { alike, nextUp } from './nextUp'

// Every split size, with the muscles each day trains.
const M = {
  Upper: ['CHEST', 'BACK', 'SHOULDERS', 'BICEPS', 'TRICEPS'], Lower: ['QUADS', 'HAMSTRINGS', 'GLUTES', 'CALVES'],
  Push: ['CHEST', 'SHOULDERS', 'TRICEPS'], Pull: ['BACK', 'BICEPS'], Legs: ['QUADS', 'HAMSTRINGS', 'CALVES'],
  Full: ['CHEST', 'BACK', 'QUADS', 'HAMSTRINGS', 'SHOULDERS'], Chest: ['CHEST'], Back: ['BACK'], Shoulders: ['SHOULDERS'], Arms: ['BICEPS', 'TRICEPS'],
  'Chest & Triceps': ['CHEST', 'TRICEPS'], 'Back & Biceps': ['BACK', 'BICEPS'], 'Shoulders & Quads': ['SHOULDERS', 'QUADS'],
  'Shoulders & Hamstrings': ['SHOULDERS', 'HAMSTRINGS'], Core: ['CORE'],
}
const day = (name) => ({ name, exercises: (M[name] || M[name.replace(/ [A-Z]$/, '')]).map((muscleGroup) => ({ muscleGroup, targetSets: 3 })) })
const SPLITS = {
  '1 day': ['Full'],
  '2 days, upper lower': ['Upper', 'Lower'],
  '2 days, full body': ['Full A', 'Full B'],
  '3 days, push pull legs': ['Push', 'Pull', 'Legs'],
  '3 days, full body': ['Full A', 'Full B', 'Full C'],
  '3 days, one name': ['Full', 'Full', 'Full'],
  '4 days, upper lower': ['Upper A', 'Lower A', 'Upper B', 'Lower B'],
  '4 days, upper lower, same names': ['Upper', 'Lower', 'Upper', 'Lower'],
  '4 days, body parts': ['Chest', 'Back', 'Legs', 'Shoulders'],
  '5 days, body parts': ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms'],
  '5 days, ppl and upper lower': ['Push', 'Pull', 'Legs', 'Upper', 'Lower'],
  '6 days, push pull legs twice': ['Push', 'Pull', 'Legs', 'Push', 'Pull', 'Legs'],
  '6 days, push pull legs A and B': ['Push A', 'Pull A', 'Legs A', 'Push B', 'Pull B', 'Legs B'],
  "6 days, Sai's": ['Chest & Triceps', 'Back & Biceps', 'Shoulders & Quads', 'Chest & Triceps', 'Back & Biceps', 'Shoulders & Hamstrings'],
  '7 days': ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Lower', 'Core'],
  '8 days': ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Push', 'Pull', 'Lower'],
}
const MONDAY = '2026-01-05'
const makePlan = (names) => ({ id: names.join(), name: 'Plan', days: names.map(day) })
const isCalendar = (n) => n === 6 || n === 7
const count = (names) => names.reduce((m, x) => ({ ...m, [x]: (m[x] || 0) + 1 }), {})
const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

/** Trains day after day. choose(suggested, i) returns the workout done, or null for a skipped day. */
function train(plan, days, choose) {
  const log = [] // newest first, like the server
  const asked = []
  for (let i = 0; i < days; i++) {
    const today = addDays(MONDAY, i)
    const r = nextUp({ plans: [plan], sessions: log, today })
    expect(r.day).toBe(plan.days[r.dayIndex])
    if (r.status === 'rest') continue
    const did = choose(r.day.name, asked.length, r)
    asked.push({ today, suggested: r.day, did, r })
    if (did) log.unshift({ name: did, sessionDate: today })
  }
  return { log, asked, done: asked.filter((a) => a.did).map((a) => a.did) }
}

describe.each(Object.entries(SPLITS))('%s', (_, names) => {
  const plan = makePlan(names)
  const n = names.length
  const weeks = 3 * 7

  it('followed as suggested, it is the plan in order', () => {
    const { done } = train(plan, weeks, (s) => s)
    done.forEach((name, i) => expect(name).toBe(names[i % n]))
  })

  it('a skipped day: 6 and 7 day plans carry on, the others do it next', () => {
    for (let skip = 0; skip < n; skip++) {
      const { asked } = train(plan, weeks, (s, i) => (i === skip ? null : s))
      const next = asked[skip + 1].suggested.name
      expect(next, `skipping ${names[skip]}`).toBe(isCalendar(n) ? names[(skip + 1) % n] : names[skip])
    }
  })

  it('every possible swap: the two trade places, nothing is lost, and it settles into an order with every day once', () => {
    for (let at = 0; at < n; at++) {
      for (let other = at + 1; other < n; other++) {
        if (names[other] === names[at]) continue
        const { done } = train(plan, 4 * 7, (s, i) => (i === at ? names[other] : s))
        const why = `${names[other]} when ${names[at]} was due: ${done.slice(0, n * 2).join(', ')}`
        // The day that was due is done within the same round (a day later at most, to keep similar days apart).
        expect(done.slice(at + 1, n + 1), why).toContain(names[at])
        // Over two rounds nobody is ahead or behind by more than the one workout in progress.
        const got = count(done.slice(0, n * 2)), want = count([...names, ...names])
        for (const name of Object.keys(want)) expect(Math.abs((got[name] || 0) - want[name]), why).toBeLessThanOrEqual(1)
        // The last full round is the plan as written, or the swapped order carrying on: where going back would put
        // two similar days together (Legs, Pull, Push, then Push), the longest rested comes first instead.
        const tail = done.slice(-n), asWritten = names.some((_x, k) => tail.every((t, i) => t === names[(k + i) % n]))
        const days = tail.map((t) => plan.days.find((d) => d.name === t))
        const apart = days.every((d, i) => i === 0 || !alike(d, days[i - 1]))
        expect(asWritten || (new Set(tail).size === n && (apart || days.every((d) => alike(d, days[0])))), `${why} ... ${tail.join(', ')}`).toBe(true)
      }
    }
  })

  it('never suggests similar workouts two days running, unless the plan does or there is nothing else', () => {
    const random = rng(5)
    for (let run = 0; run < 60; run++) {
      const { asked } = train(plan, weeks, (s) => (random() < 0.25 ? names[Math.floor(random() * n)] : random() < 0.1 ? null : s))
      asked.forEach((a, i) => {
        const before = asked[i - 1]
        if (!before?.did || addDays(before.today, 1) !== a.today) return
        const last = plan.days.find((d) => d.name === before.did)
        if (!alike(last, a.suggested)) return
        const planned = names.some((x, k) => (k + 1 < n || !isCalendar(n) || n === 7) && alike(day(x), day(names[(k + 1) % n])) && names[(k + 1) % n] === a.suggested.name)
        const ahead = a.r.schedule ? a.r.schedule.slice((new Date(`${a.today}T00:00:00`).getDay() + 6) % 7).map((k) => plan.days[k]) : plan.days
        expect(planned || ahead.every((d) => alike(last, d)), `${before.did} then ${a.suggested.name}`).toBe(true)
      })
    }
  })

  it('stays balanced for someone who swaps and skips at random', () => {
    const random = rng(9)
    for (let run = 0; run < 40; run++) {
      const { done, asked } = train(plan, 10 * 7, (s) => (random() < 0.1 ? null : random() < 0.2 ? names[Math.floor(random() * n)] : s))
      expect(asked.length).toBeGreaterThan(0)
      if (isCalendar(n)) continue // a skipped day is not made up there, so counts may differ
      const got = count(done), per = count(names)
      const rounds = Object.keys(per).map((name) => (got[name] || 0) / per[name])
      expect(Math.max(...rounds) - Math.min(...rounds), JSON.stringify(got)).toBeLessThanOrEqual(8)
    }
  })

  it('gives the same answer from the last 60 workouts as from all of them', () => {
    const random = rng(13)
    let same = 0, all = 0
    for (let run = 0; run < 12; run++) {
      const { log } = train(plan, 16 * 7, (s) => (random() < 0.15 ? names[Math.floor(random() * n)] : random() < 0.1 ? null : s))
      for (let cut = 0; cut < 20 && log.length - cut > 65; cut++) {
        const history = log.slice(cut), today = addDays(history[0].sessionDate, 1)
        const full = nextUp({ plans: [plan], sessions: history, today })
        const recent = nextUp({ plans: [plan], sessions: history.slice(0, 60), total: history.length, today })
        all++
        if (full.day.name === recent.day.name) same++
      }
    }
    expect(all).toBeGreaterThan(100)
    expect(same / all, `${same} of ${all}`).toBeGreaterThanOrEqual(n > 7 ? 0.97 : 0.98)
  })

  it('lists what is still to come this week in the order it will be suggested', () => {
    if (isCalendar(n)) return
    const log = [{ name: names[n - 1], sessionDate: MONDAY }]
    const r = nextUp({ plans: [plan], sessions: log, today: addDays(MONDAY, 1) })
    const { asked } = train(plan, n + 2, (s, i) => (i === 0 ? names[n - 1] : s))
    expect(r.upcoming.map((k) => names[k])).toEqual(asked.slice(1, 1 + r.upcoming.length).map((a) => a.suggested.name))
  })
})

// Every order the first round can be trained in, on every split of 2 to 5 days.
const orders = (xs) => (xs.length < 2 ? [xs] : [...new Map(xs.flatMap((x, i) => orders([...xs.slice(0, i), ...xs.slice(i + 1)]).map((r) => [[x, ...r].join('|'), [x, ...r]]))).values()])
describe.each(Object.entries(SPLITS).filter(([, names]) => names.length >= 2 && names.length <= 5))('every order: %s', (_, names) => {
  const plan = makePlan(names)
  const n = names.length
  const dayNamed = (name) => plan.days.find((d) => d.name === name)
  const allAlike = plan.days.every((d) => alike(d, plan.days[0]))
  /** Similar workouts next to each other, going round: the lifter's own choice here, never the app's. */
  const touching = (list) => list.some((x, i) => alike(dayNamed(x), dayNamed(list[(i + 1) % list.length])))
  const go = (first, more) => {
    const { done } = train(plan, first.filter(Boolean).length + more + first.filter((x) => x === null).length, (s, i) => (i < first.length ? first[i] : s))
    return done.slice(first.filter(Boolean).length)
  }

  it('the order you train in carries on, round after round', () => {
    for (const first of orders(names)) {
      const next = go(first, 3 * n), why = `did ${first.join(', ')}, then ${next.join(', ')}`
      if (allAlike || !touching(first)) expect(next, why).toEqual([...first, ...first, ...first])
      // Similar days trained back to back are pulled apart, and over three rounds nothing falls behind.
      const got = count(next), want = count([...names, ...names, ...names])
      for (const name of Object.keys(want)) expect(Math.abs((got[name] || 0) - want[name]), why).toBeLessThanOrEqual(1)
      if (!allAlike && !names.some((x, i) => alike(dayNamed(x), dayNamed(names[(i + 1) % n])))) expect(touching(next.slice(n, 2 * n)), why).toBe(false)
    }
  })

  it('partway through a round, never one already done while another is waiting', () => {
    for (const first of orders(names)) {
      for (let k = 1; k < n; k++) {
        const did = first.slice(0, k), left = [...names]
        for (const x of did) left.splice(left.indexOf(x), 1)
        const [next] = go(did, 1)
        const similar = left.every((x) => alike(dayNamed(x), dayNamed(did.at(-1))))
        if (!similar || allAlike) expect(left, `did ${did.join(', ')}, then ${next}`).toContain(next)
      }
    }
  })

  it('a day off changes nothing: what was due is still due', () => {
    for (const first of orders(names)) {
      for (let k = 1; k <= n; k++) {
        const did = first.slice(0, k)
        expect(go([...did, null], n), did.join(', ')).toEqual(go(did, n))
        expect(go([...did, null, null], n), did.join(', ')).toEqual(go(did, n))
      }
    }
  })

  it('repeating one you already did this round leaves the others due', () => {
    for (const first of orders(names)) {
      for (let k = 1; k < n; k++) {
        const did = first.slice(0, k), left = [...names]
        for (const x of did) left.splice(left.indexOf(x), 1)
        for (const extra of did.filter((x) => !left.includes(x))) {
          const next = go([...did, extra], left.length + 2)
          for (const x of left) expect(next, `did ${did.join(', ')} and ${extra} again`).toContain(x)
        }
      }
    }
  })
})

describe('the examples in words', () => {
  const after = (names, did, more) => {
    const plan = makePlan(names)
    return train(plan, names.length > 5 ? 7 : did.length + more, (s, i) => did[i] ?? s).done.slice(did.length, did.length + more)
  }
  it('2 days: Lower first, then Upper, and they keep alternating', () => {
    expect(after(SPLITS['2 days, upper lower'], ['Lower'], 4)).toEqual(['Upper', 'Lower', 'Upper', 'Lower'])
  })
  it('3 days: Pull first, then Push, then Legs', () => {
    expect(after(SPLITS['3 days, push pull legs'], ['Pull'], 5)).toEqual(['Push', 'Legs', 'Pull', 'Push', 'Legs'])
  })
  it('3 days: Legs, Pull, Push goes on with Legs, not back to Pull', () => {
    expect(after(SPLITS['3 days, push pull legs'], ['Legs', 'Pull', 'Push'], 3)).toEqual(['Legs', 'Pull', 'Push'])
  })
  it('4 days: Upper B first puts Upper A where Upper B was', () => {
    expect(after(SPLITS['4 days, upper lower'], ['Upper B'], 7)).toEqual(['Lower A', 'Upper A', 'Lower B', 'Upper B', 'Lower A', 'Upper A', 'Lower B'])
  })
  it('5 days: Legs first puts Chest where Legs was', () => {
    expect(after(SPLITS['5 days, body parts'], ['Legs'], 5)).toEqual(['Back', 'Chest', 'Shoulders', 'Arms', 'Legs'])
  })
  it('6 days: Shoulders & Quads on Monday puts Chest & Triceps on Wednesday', () => {
    expect(after(SPLITS["6 days, Sai's"], ['Shoulders & Quads', 'Back & Biceps'], 4)).toEqual(['Chest & Triceps', 'Shoulders & Hamstrings', 'Back & Biceps', 'Chest & Triceps'])
  })
})
