import { addDays, daysBetween, parseIso, today as todayIso, weekStartOf } from './math'

// Plans with this many days or more follow the calendar (Day 1 = Monday ... Sunday rest).
// Shorter plans follow their own order: a skipped workout is the next one you do.
export const CALENDAR_FROM = 6
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const same = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase()
const weekdayIndex = (isoDate) => (parseIso(isoDate).getDay() + 6) % 7 // Monday = 0

/** Index of the plan day a session was, matched by name. -1 when it wasn't from this plan. */
const dayOf = (plan, session) => plan.days.findIndex((d) => same(d.name, session.name))

/** The plan you are following: the one your latest plan workout came from, else the newest plan. */
export function activePlan(plans, sessions) {
  const sorted = [...sessions].sort((a, b) => (a.sessionDate < b.sessionDate ? 1 : -1))
  for (const s of sorted) {
    const plan = plans.find((p) => dayOf(p, s) >= 0)
    if (plan) return plan
  }
  return plans[0] || null
}

/**
 * What to train next and how the week stands.
 * sessions: [{ name, sessionDate }] in any order. Returns null when there is no plan.
 */
export function nextUp({ plans, sessions, today = todayIso() }) {
  const plan = activePlan(plans || [], sessions || [])
  if (!plan || plan.days.length === 0) return null
  const n = plan.days.length
  const calendar = n >= CALENDAR_FROM
  const mine = (sessions || []).filter((s) => dayOf(plan, s) >= 0).sort((a, b) => (a.sessionDate < b.sessionDate ? 1 : -1))
  const last = mine[0] || null
  // Any workout today counts as today's training, planned or not (an empty workout, a swapped day).
  const doneToday = (sessions || []).some((s) => s.sessionDate === today)

  // Which plan day each session was. When two days share a name (Chest twice a week),
  // take the first matching day after the one before it, so the order still moves forward.
  const position = () => {
    let idx = -1
    for (const s of [...mine].reverse()) {
      const matches = plan.days.map((d, i) => (same(d.name, s.name) ? i : -1)).filter((i) => i >= 0)
      idx = matches.find((i) => i > idx) ?? matches[0]
    }
    return idx
  }

  // Week so far (Monday to Sunday), counting every workout, planned or not.
  const monday = weekStartOf(today)
  const thisWeek = (sessions || []).filter((s) => s.sessionDate >= monday && s.sessionDate <= today)
  const done = new Set(thisWeek.map((s) => s.sessionDate)).size
  const target = Math.min(n, 7)
  const left = Math.max(0, target - done)
  const daysLeft = 7 - weekdayIndex(today) - (doneToday ? 1 : 0)
  const week = { done, target, left, daysLeft, spare: daysLeft - left }

  if (calendar) {
    const todayIdx = weekdayIndex(today)
    // Missed: planned days earlier this week with no matching workout.
    // Missed: planned days earlier this week with no workout of that name on that weekday.
    const missed = plan.days
      .map((d, i) => ({ d, i }))
      .filter(({ d, i }) => i < todayIdx && !thisWeek.some((s) => same(s.name, d.name) && weekdayIndex(s.sessionDate) === i))
      .map(({ d }) => d.name)
    const scheduled = todayIdx < n ? todayIdx : null
    if (scheduled === null || doneToday) {
      // Rest day, or today's done: point at the next scheduled day.
      let ahead = 1
      while (ahead <= 7 && weekdayIndex(addDays(today, ahead)) >= n) ahead++
      const idx = weekdayIndex(addDays(today, ahead))
      return { plan, mode: 'calendar', status: doneToday ? 'done' : 'rest', dayIndex: idx, day: plan.days[idx],
        when: ahead === 1 ? 'Tomorrow' : WEEKDAYS[idx], missed, week, last }
    }
    return { plan, mode: 'calendar', status: 'today', dayIndex: scheduled, day: plan.days[scheduled], when: 'Today', missed, week, last }
  }

  // Order mode: the day after the last one you finished.
  const lastIdx = last ? position() : -1
  const idx = (lastIdx + 1) % n
  return {
    plan, mode: 'order', status: doneToday ? 'done' : 'today', dayIndex: idx, day: plan.days[idx],
    when: doneToday ? 'Next time' : 'Today', missed: [], week, last,
    lastAgo: last ? daysBetween(last.sessionDate, today) : null,
  }
}

/** One line on how the week is going. */
export function weekLine({ done, target, left, daysLeft, spare }) {
  if (left === 0) return `Week done: ${done} of ${target} workouts.`
  const days = `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`
  const workouts = `${left} ${left === 1 ? 'workout' : 'workouts'} left`
  if (spare > 0) return `${workouts}, ${days}. ${spare} spare ${spare === 1 ? 'day' : 'days'}.`
  if (spare === 0) return `${workouts}, ${days}. No spare days.`
  return `${workouts} but only ${days}.`
}
