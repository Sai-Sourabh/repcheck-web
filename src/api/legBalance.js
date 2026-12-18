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

/** A workout counts as a leg day when most of its sets hit quads, hamstrings, glutes or calves. */
export function isLegDay(workout) {
  let lower = 0, all = 0
  for (const block of workout?.exercises || []) {
    const n = block.sets?.length || 0
    all += n
    if (LOWER.has(block.muscleGroup)) lower += n
  }
  return all > 0 && lower * 2 > all
}

/** Leg days in the week starting weekStart (Monday), from workout details. */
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
