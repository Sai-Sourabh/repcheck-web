import { addDays, daysBetween, parseIso, today as todayIso, weekStartOf } from './math'

// 6 and 7 day plans follow the calendar (Day 1 = Monday ... Sunday rest): skipping a day moves nothing.
// Every other plan follows its own order: a skipped workout is the next one you do.
// In both, training another plan day than the one due swaps the two.
export const CALENDAR_FROM = 6
const CALENDAR_TO = 7
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const same = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase()
const weekdayIndex = (isoDate) => (parseIso(isoDate).getDay() + 6) % 7 // Monday = 0

const shares = new WeakMap() // asked many times for the same few days
/** Share of a day's sets that go to each muscle. */
function muscleShare(day) {
  if (shares.has(day)) return shares.get(day)
  const share = new Map()
  shares.set(day, share)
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

/** The most rested of the candidates; the plan's order settles a tie. */
const mostRested = (candidates, rest) => candidates.reduce((best, c) => (best === undefined || rest(c) > rest(best) ? c : best), undefined)

/** Fewest days the plan itself leaves between a workout and one like it, across the week. 2 when it comes once: just not two days running. */
function planGap(plan, day) {
  const at = plan.days.flatMap((d, i) => (i < 7 && alike(d, day) ? [i] : []))
  return at.length < 2 ? 2 : Math.min(...at.map((i, k) => (k ? i - at[k - 1] : i + 7 - at.at(-1))))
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
  const once = (find) => { const found = new Map(); return (key) => { if (!found.has(key)) found.set(key, find(key)); return found.get(key) } }
  const trainedOn = once((slot) => { const date = addDays(monday, slot); return sessions.filter((s) => s.sessionDate === date) })
  const planned = once((slot) => trainedOn(slot).map((s) => plan.days[dayOf(plan, s)]).filter(Boolean))
  const gap = once((d) => planGap(plan, d))

  // A swap or an extra workout can bring a workout back sooner than the plan ever does (chest on Wednesday, then
  // Thursday's chest). The one you trained longest ago takes its place: legs from Monday, not back from Tuesday.
  const on = (slot) => (slot >= open ? [day(slot)] : planned(slot))
  const daysSince = (slot, matches) => {
    for (let ago = 1; ago <= 7; ago++) if (on(slot - ago).some(matches)) return ago
    return 8
  }
  // Last week only counts for the day before: every week starts from the plan again.
  const tooSoon = (d, slot) => {
    const ago = daysSince(slot, (x) => alike(d, x))
    return ago < gap(d) && (ago === 1 || ago <= slot)
  }
  const rest = (d, slot) => {
    // A couple of sets on the side don't count as training a muscle.
    const main = (x, m) => (muscleShare(x).get(m) || 0) >= 0.2
    const days = [...muscleShare(d).keys()].filter((m) => main(d, m)).map((m) => daysSince(slot, (x) => main(x, m)))
    if (!days.length) return daysSince(slot, (x) => same(x.name, d.name))
    // Only as rested as the muscle trained last; the others settle a tie.
    return Math.min(...days) + days.reduce((a, b) => a + b, 0) / days.length / 100
  }
  const settle = (slot) => {
    if (!tooSoon(day(slot), slot)) return
    const later = schedule.map((_, i) => i).filter((i) => i > slot)
    const likeYesterday = (d) => on(slot - 1).some((x) => alike(d, x))
    const free = later.filter((i) => !tooSoon(day(i), slot))
    // Nothing left with its full rest: at least not the same as the day before, if that is what this would be.
    const pool = free.length || !likeYesterday(day(slot)) ? free : later.filter((i) => !likeYesterday(day(i)))
    const other = mostRested(pool, (i) => rest(day(i), slot))
    if (other !== undefined) swap(slot, other)
  }

  for (let slot = 0; slot < slots; slot++) {
    settle(slot) // days gone by too, so each is compared with what was suggested that day
    if (slot >= open) continue
    const trained = trainedOn(slot)
    if (trained.some((s) => same(s.name, name(slot)))) { done[slot] = true; continue }
    // A day missed earlier in the week is being made up; otherwise a later day was brought forward.
    const from = schedule.findIndex((_, i) => i !== slot && !done[i] && trained.some((s) => same(s.name, name(i))))
    if (from >= 0) { swap(slot, from); done[slot] = true }
  }
  return { schedule, done }
}

const everyDay = (plan) => [...plan.days.keys()]
/** The next round: the order they were last done in, so a swap carries on and every workout keeps its full rest. */
const nextRound = (plan, log) => everyDay(plan).sort((a, b) => log.lastIndexOf(a) - log.lastIndexOf(b))

/**
 * An order plan after one more workout. round: the days still to do this round, in the order they come up.
 * Doing a later day swaps it with the one due: Legs when Chest is due puts Chest where Legs was.
 * Repeating a day already done this round is an extra: what was due still is.
 */
function step(plan, { round, log }, did) {
  const after = [...log, did]
  if (!round.includes(did)) return { round, last: did, log: after }
  const queue = [...round]
  queue[queue.indexOf(did)] = queue[0]
  const rest = queue.slice(1)
  return { round: rest.length ? rest : nextRound(plan, after), last: did, log: after }
}

/** Replays the plan workouts done (names, oldest first), counting the ones that weren't the day due. */
function replay(plan, names, assumedDone = []) {
  let state = { round: everyDay(plan).filter((i) => !assumedDone.includes(i)), last: -1, log: [] }
  let surprises = 0
  for (const name of names) {
    const due = suggest(plan, state)
    const is = (i) => same(plan.days[i].name, name)
    if (!is(due)) surprises++
    // Two days can share a name (Chest twice a week): the one due, else the first still to do.
    state = step(plan, state, is(due) ? due : state.round.find(is) ?? everyDay(plan).find(is))
  }
  return { ...state, surprises }
}

/**
 * The day due next: the first of the round. When that is too similar to the one just done, and the plan doesn't
 * have them back to back, the day done longest ago comes first instead.
 */
function suggest(plan, { round, last, log }) {
  const n = plan.days.length
  const due = round[0]
  if (last < 0 || (last + 1) % n === due || !alike(plan.days[due], plan.days[last])) return due
  const different = (list) => list.filter((i) => !alike(plan.days[i], plan.days[last]))
  const pool = different(round).length ? different(round) : different(everyDay(plan))
  return mostRested(pool, (i) => log.length - log.lastIndexOf(i)) ?? due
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
    const idx = suggest(plan, state)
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
