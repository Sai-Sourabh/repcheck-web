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

// ---- the split, and the colour of each half of the body figure

const emptyHalves = () => ({ upper: 0, lower: 0 })
const halfOf = (muscle) => (LOWER.has(muscle) ? 'lower' : 'upper')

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
 * How the split looks next to 60% upper, 40% lower. Green from 55 to 67% upper, then a yellow edge, then red.
 * upper, lower: tone of each half. early: too little logged to call it.
 */
export function splitVerdict({ upperPct, total }, early = false) {
  if (!total) return { title: 'No sets yet', upper: 'plain', lower: 'plain' }
  if (early) return { title: 'Too early to tell', upper: 'plain', lower: 'plain' }
  if (upperPct > 72) return { title: 'Legs need more sets', upper: 'plain', lower: 'red' }
  if (upperPct > 67) return { title: 'Legs are a bit short', upper: 'plain', lower: 'yellow' }
  if (upperPct < 45) return { title: 'Upper body needs more sets', upper: 'red', lower: 'plain' }
  if (upperPct < 55) return { title: 'Upper body is a bit short', upper: 'yellow', lower: 'plain' }
  return { title: 'A good split', upper: 'green', lower: 'green' }
}

/** Nothing logged last week: the new week gets until Thursday before the split is called uneven. */
export const tooEarly = (lastWeek, date) => lastWeek.upper + lastWeek.lower === 0 && weekday(date) < 4
