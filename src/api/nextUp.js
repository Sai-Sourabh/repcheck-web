import { addDays, daysBetween, parseIso, today as todayIso, weekStartOf } from './math'

// Plans with this many days or more follow the calendar (Day 1 = Monday ... Sunday rest).
// Training another plan day than the one scheduled swaps the two for this week; skipping a day moves nothing.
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
 * This week's plan day for each weekday (indexes into plan.days), after the swaps the lifter made.
 * Shoulders on Monday instead of Wednesday puts Monday's chest on Wednesday. Every week starts from the plan again.
 * open: the first weekday still to train.
 */
export function weekSchedule(plan, thisWeek, open) {
  const slots = Math.min(plan.days.length, 7)
  const schedule = Array.from({ length: slots }, (_, i) => i)
  const done = schedule.map(() => false)
  const name = (slot) => plan.days[schedule[slot]].name
  const swap = (a, b) => { [schedule[a], schedule[b]] = [schedule[b], schedule[a]] }

  for (let slot = 0; slot < slots; slot++) {
    const trained = thisWeek.filter((s) => weekdayIndex(s.sessionDate) === slot)
    if (trained.some((s) => same(s.name, name(slot)))) { done[slot] = true; continue }
    // A day missed earlier in the week is being made up; otherwise a later day was brought forward.
    const from = schedule.findIndex((_, i) => i !== slot && !done[i] && trained.some((s) => same(s.name, name(i))))
    if (from >= 0) { swap(slot, from); done[slot] = true }
  }

  // A swap can put the same workout on two days running (chest on Wednesday, then Thursday's chest).
  // Bring the next different workout forward, unless the plan itself has them back to back.
  for (let slot = Math.max(1, open); slot < slots; slot++) {
    const before = slot - 1 >= open || done[slot - 1]
    if (!before || !same(name(slot), name(slot - 1)) || same(plan.days[slot].name, plan.days[slot - 1].name)) continue
    const other = schedule.findIndex((_, i) => i > slot && !same(name(i), name(slot)))
    if (other > 0) swap(slot, other)
  }
  return { schedule, done }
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
    const { schedule, done: trained } = weekSchedule(plan, thisWeek, doneToday ? todayIdx + 1 : todayIdx)
    // Missed: planned days earlier this week that were not trained, on their own day or swapped.
    const missed = schedule.filter((_, i) => i < todayIdx && !trained[i]).map((i) => plan.days[i].name)
    const scheduled = todayIdx < n ? schedule[todayIdx] : null
    if (scheduled === null || doneToday) {
      // Rest day, or today's done: point at the next scheduled day.
      let ahead = 1
      while (ahead <= 7 && weekdayIndex(addDays(today, ahead)) >= n) ahead++
      const weekday = weekdayIndex(addDays(today, ahead))
      // Past Sunday it is a new week, back to the plan as written.
      const idx = todayIdx + ahead < 7 ? schedule[weekday] : weekday
      return { plan, mode: 'calendar', status: doneToday ? 'done' : 'rest', dayIndex: idx, day: plan.days[idx],
        when: ahead === 1 ? 'Tomorrow' : WEEKDAYS[weekday], missed, week, last, schedule }
    }
    return { plan, mode: 'calendar', status: 'today', dayIndex: scheduled, day: plan.days[scheduled], when: 'Today', missed, week, last, schedule }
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
