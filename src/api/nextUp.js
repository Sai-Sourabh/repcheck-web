import { addDays, daysBetween, parseIso, today as todayIso, weekStartOf } from './math'

// 6 and 7 day plans follow the calendar (Day 1 = Monday ... Sunday rest): skipping a day moves nothing.
// Every other plan follows its own order: a skipped workout is the next one you do.
// In both, training another plan day than the one due swaps the two.
export const CALENDAR_FROM = 6
const CALENDAR_TO = 7
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const same = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase()
const weekdayIndex = (isoDate) => (parseIso(isoDate).getDay() + 6) % 7 // Monday = 0

/** Share of a day's sets that go to each muscle. */
function muscleShare(day) {
  const share = new Map()
  let total = 0
  for (const e of day.exercises || []) {
    if (!e.muscleGroup) continue
    const sets = e.targetSets || 3
    share.set(e.muscleGroup, (share.get(e.muscleGroup) || 0) + sets)
    total += sets
  }
  for (const [m, sets] of share) share.set(m, sets / total)
  return share
}

/** Too similar to train two days running: the same name, or mostly the same muscles (Upper A and Upper B). */
export function alike(a, b) {
  if (same(a.name, b.name)) return true
  const other = muscleShare(b)
  let overlap = 0
  for (const [m, part] of muscleShare(a)) overlap += Math.min(part, other.get(m) || 0)
  return overlap >= 0.6
}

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
 * The plan day for each weekday of a week (indexes into plan.days), after the swaps the lifter made.
 * Shoulders on Monday instead of Wednesday puts Monday's chest on Wednesday. Every week starts from the plan again.
 * open: the first weekday still to train.
 */
export function weekSchedule(plan, sessions, monday, open) {
  const slots = Math.min(plan.days.length, 7)
  const schedule = Array.from({ length: slots }, (_, i) => i)
  const done = schedule.map(() => false)
  const day = (slot) => plan.days[schedule[slot]]
  const name = (slot) => day(slot).name
  const swap = (a, b) => { [schedule[a], schedule[b]] = [schedule[b], schedule[a]] }
  const trainedOn = (slot) => sessions.filter((s) => s.sessionDate === addDays(monday, slot))

  for (let slot = 0; slot < open; slot++) {
    if (slot >= slots) break
    const trained = trainedOn(slot)
    if (trained.some((s) => same(s.name, name(slot)))) { done[slot] = true; continue }
    // A day missed earlier in the week is being made up; otherwise a later day was brought forward.
    const from = schedule.findIndex((_, i) => i !== slot && !done[i] && trained.some((s) => same(s.name, name(i))))
    if (from >= 0) { swap(slot, from); done[slot] = true }
  }

  // A swap or an extra workout can put similar ones on two days running (chest on Wednesday, then Thursday's
  // chest). Bring the next different workout forward, unless the plan itself has them back to back.
  for (let slot = open; slot < slots; slot++) {
    const before = slot > open ? [day(slot - 1)] : trainedOn(slot - 1).map((s) => plan.days[dayOf(plan, s)]).filter(Boolean)
    const clash = (d) => before.some((b) => alike(d, b))
    const planned = plan.days[slot - 1] || (slots === 7 ? plan.days[6] : null)
    if (!clash(day(slot)) || (planned && alike(plan.days[slot], planned))) continue
    const other = schedule.findIndex((_, i) => i > slot && !clash(day(i)))
    if (other > 0) swap(slot, other)
  }
  return { schedule, done }
}

const everyDay = (plan) => [...plan.days.keys()]

/**
 * An order plan after one more workout. round: the days still to do this round, in the order they come up.
 * Doing a later day swaps it with the one due: Legs when Chest is due puts Chest where Legs was.
 */
function step(plan, { round }, did) {
  // Already done this round: it is brought forward from the next one.
  const queue = round.includes(did) ? [...round] : [...round, ...everyDay(plan)]
  queue[queue.indexOf(did)] = queue[0]
  // A day is never owed twice.
  const rest = [...new Set(queue.slice(1))]
  return { round: rest.length ? rest : everyDay(plan), last: did }
}

/** Replays the plan workouts done (names, oldest first), counting the ones that weren't the day due. */
function replay(plan, names, assumedDone = []) {
  let state = { round: everyDay(plan).filter((i) => !assumedDone.includes(i)), last: -1 }
  let surprises = 0
  for (const name of names) {
    const due = suggest(plan, state.round, state.last)
    const is = (i) => same(plan.days[i].name, name)
    if (!is(due)) surprises++
    // Two days can share a name (Chest twice a week): the one due, else the first still to do.
    state = step(plan, state, is(due) ? due : state.round.find(is) ?? everyDay(plan).find(is))
  }
  return { ...state, surprises }
}

/** The day due next: the first of the round, unless it is too similar to the one just done and the plan doesn't have them back to back. */
function suggest(plan, round, last) {
  const n = plan.days.length
  const due = round[0]
  if (last < 0 || (last + 1) % n === due || !alike(plan.days[due], plan.days[last])) return due
  return [...round, ...everyDay(plan)].find((i) => !alike(plan.days[i], plan.days[last])) ?? due
}

/** The round so far. When older workouts are cut off, start from the point in the plan that best explains the ones we have. */
function currentRound(plan, names, complete) {
  if (complete || !names.length) return replay(plan, names)
  const n = plan.days.length
  let best = null
  const starts = n <= CALENDAR_TO ? 2 ** n - 1 : n
  for (let k = 0; k < starts; k++) {
    const done = everyDay(plan).filter((i) => (n <= CALENDAR_TO ? (k >> i) & 1 : i < k))
    const r = replay(plan, names, done)
    if (!best || r.surprises < best.surprises) best = r
  }
  return best
}

/**
 * What to train next and how the week stands.
 * sessions: [{ name, sessionDate }], newest first when several share a date. total: how many workouts there are
 * in all, when sessions holds only the latest. Returns null when there is no plan.
 */
export function nextUp({ plans, sessions, total, today = todayIso() }) {
  const plan = activePlan(plans || [], sessions || [])
  if (!plan || plan.days.length === 0) return null
  const n = plan.days.length
  const calendar = n >= CALENDAR_FROM && n <= CALENDAR_TO
  const mine = (sessions || []).filter((s) => dayOf(plan, s) >= 0).reverse().sort((a, b) => a.sessionDate.localeCompare(b.sessionDate))
  const last = mine.at(-1) || null
  // Any workout today counts as today's training, planned or not (an empty workout, a swapped day).
  const doneToday = (sessions || []).some((s) => s.sessionDate === today)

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
    const { schedule, done: trained } = weekSchedule(plan, sessions || [], monday, doneToday ? todayIdx + 1 : todayIdx)
    // Missed: planned days earlier this week that were not trained, on their own day or swapped.
    const missed = schedule.filter((_, i) => i < todayIdx && !trained[i]).map((i) => plan.days[i].name)
    const scheduled = todayIdx < n ? schedule[todayIdx] : null
    if (scheduled === null || doneToday) {
      // Rest day, or today's done: point at the next scheduled day.
      let ahead = 1
      while (ahead <= 7 && weekdayIndex(addDays(today, ahead)) >= n) ahead++
      const weekday = weekdayIndex(addDays(today, ahead))
      // Past Sunday it is a new week, back to the plan.
      const idx = todayIdx + ahead < 7 ? schedule[weekday] : weekSchedule(plan, sessions || [], addDays(monday, 7), 0).schedule[weekday]
      return { plan, mode: 'calendar', status: doneToday ? 'done' : 'rest', dayIndex: idx, day: plan.days[idx],
        when: ahead === 1 ? 'Tomorrow' : WEEKDAYS[weekday], missed, week, last, schedule }
    }
    return { plan, mode: 'calendar', status: 'today', dayIndex: scheduled, day: plan.days[scheduled], when: 'Today', missed, week, last, schedule }
  }

  // Order mode: what comes up from here, day by day, if you follow it.
  const names = mine.map((s) => s.name)
  let state = currentRound(plan, names, total == null || total <= (sessions || []).length)
  const upcoming = []
  while (upcoming.length < Math.max(1, left)) {
    const idx = suggest(plan, state.round, state.last)
    upcoming.push(idx)
    state = step(plan, state, idx)
  }
  const idx = upcoming[0]
  return {
    plan, mode: 'order', status: doneToday ? 'done' : 'today', dayIndex: idx, day: plan.days[idx],
    when: doneToday ? 'Next time' : 'Today', missed: [], week, last, upcoming,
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
