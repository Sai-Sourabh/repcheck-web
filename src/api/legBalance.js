import { addDays, weekStartOf } from './math'

export const LOWER = new Set(['QUADS', 'HAMSTRINGS', 'GLUTES', 'CALVES'])

/** Upper vs lower share of working sets over this week and last week, from the weekly volume report. */
export function upperLower(volume) {
  let upper = 0, lower = 0
  for (const m of volume?.muscles || []) {
    const sets = (m.totalSets || 0) + (m.previousWeekSets || 0)
    if (LOWER.has(m.muscleGroup)) lower += sets
    else upper += sets
  }
  const total = upper + lower
  return {
    upperSets: Math.round(upper), lowerSets: Math.round(lower),
    upperPct: total ? Math.round((upper / total) * 100) : 0,
    lowerPct: total ? 100 - Math.round((upper / total) * 100) : 0,
    total,
  }
}

/** Sets per muscle group, from a line in the workout list or from a whole workout. */
function muscleSets(workout) {
  if (workout?.setsByMuscle) return Object.entries(workout.setsByMuscle)
  return (workout?.exercises || []).map((block) => [block.muscleGroup, block.sets?.length || 0])
}

/** A workout counts as a leg day when most of its sets hit quads, hamstrings, glutes or calves. */
export function isLegDay(workout) {
  let lower = 0, all = 0
  for (const [muscle, n] of muscleSets(workout)) {
    all += n
    if (LOWER.has(muscle)) lower += n
  }
  return all > 0 && lower * 2 > all
}

/** Leg days in the week starting weekStart (Monday). */
export function legDaysIn(workouts, weekStart) {
  const end = addDays(weekStart, 6)
  return workouts.filter((w) => w && w.sessionDate >= weekStart && w.sessionDate <= end && isLegDay(w)).length
}

/** ISO weekday, Monday 1 … Sunday 7. */
export function weekday(isoDate) {
  const d = new Date(isoDate + 'T00:00:00')
  return d.getDay() === 0 ? 7 : d.getDay()
}

/**
 * Whether to nudge toward a leg day. With a goal of 2: from Thursday if none
 * are done yet, from Friday if one is. In general, n missing days nudge from day 6 - n.
 */
export function legNudge({ legDays, goal, date }) {
  const missing = goal - legDays
  if (missing <= 0) return false
  return weekday(date) >= Math.max(1, 6 - missing)
}

export const thisAndLastWeek = (date) => {
  const thisWeek = weekStartOf(date)
  return { thisWeek, lastWeek: addDays(thisWeek, -7) }
}

// ---- colour of each half of the body figure

/** A half is behind when it got under this share of the work the other half got, each against its own target. */
export const EVEN_ENOUGH = 0.6

const emptyHalves = () => ({ upper: 0, lower: 0 })
const halfOf = (muscle) => (LOWER.has(muscle) ? 'lower' : 'upper')

/** Sets a week each half should get: what the plan holds, or the growth minimums for a half the plan leaves out. */
export function weeklyTarget(plan, muscles) {
  const target = emptyHalves()
  for (const day of (plan?.days || []).slice(0, 7)) {
    for (const e of day.exercises || []) if (e.muscleGroup) target[halfOf(e.muscleGroup)] += e.targetSets || 3
  }
  const minimum = emptyHalves()
  for (const m of muscles || []) minimum[halfOf(m.muscleGroup)] += m.mev || 0
  return { upper: target.upper || minimum.upper, lower: target.lower || minimum.lower }
}

/** Logged sets per half in the week starting weekStart. */
export function setsIn(workouts, weekStart) {
  const end = addDays(weekStart, 6)
  const sets = emptyHalves()
  for (const w of workouts || []) {
    if (!w || w.sessionDate < weekStart || w.sessionDate > end) continue
    for (const [muscle, n] of muscleSets(w)) sets[halfOf(muscle)] += n
  }
  return sets
}

/**
 * Tone of each half: 'green' once all its sets for the week are in, 'red' when it is clearly behind the
 * other half over last week and this week, else 'plain' (the figure's natural muscle colour).
 */
export function bodyTones({ thisWeek, lastWeek, target, date }) {
  // Nothing logged last week: give the new week until Thursday before calling anything uneven.
  const judge = lastWeek.upper + lastWeek.lower > 0 || weekday(date) >= 4
  const share = (half) => (target[half] > 0 ? (thisWeek[half] + lastWeek[half]) / target[half] : null)
  const tone = (half, other) => {
    if (target[half] > 0 && thisWeek[half] >= target[half]) return 'green'
    const mine = share(half), theirs = share(other)
    if (judge && mine !== null && theirs > 0 && mine < theirs * EVEN_ENOUGH) return 'red'
    return 'plain'
  }
  return { upper: tone('upper', 'lower'), lower: tone('lower', 'upper') }
}
