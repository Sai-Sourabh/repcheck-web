// Green, yellow and red from a lift's recent sessions, not from the last one alone.
// Same rules as the backend's ProgressJudge.judgeV4 and judgeV5; the app uses V5.
//   UP    green: a new best
//   SAME  no colour: a normal day, also a slightly worse one
//   HOLD  yellow: no new best for twice as long as this lift usually takes
//   DOWN  red: clearly below the sessions before, twice in a row
import { LOW } from './progression'
import { daysBetween, estimateOneRm, judgeTopV3, toppedOut, weightKey } from './math'

/** A best is the best of the last 6 months, so a long cut or an injury does not leave a lift yellow for good. */
export const BEST_WINDOW_DAYS = 182
/** Longer than this without the lift is a break: counting starts again on the first session back. */
export const BREAK_DAYS = 28
export const MIN_SESSIONS = 3
/** Yellow comes at twice the usual wait between bests, never before 3 weeks or after 12. */
export const PACE_FACTOR = 2
export const PACE_BESTS = 5
export const MIN_LIMIT_DAYS = 21
export const MAX_LIMIT_DAYS = 84
/** Until a lift has 3 waits to learn its pace from. */
export const UNKNOWN_PACE_DAYS = 42
/** More than this much off the bar is a choice (a lighter week, a restart), not a slip. */
export const LIGHTER_SHARE = 0.1

const sum = (xs, count) => xs.slice(0, count).reduce((a, b) => a + b, 0)

/** One session as the rules see it. sets: [{ weightKg, reps, holdSeconds }], reps already clean. */
function sessionOf({ date, sets }, first) {
  const all = sets.map((s) => {
    const w = Number(s.weightKg) || 0, reps = Number(s.reps) || 0
    // Bodyweight sets have no load, so a rep counts for as many seconds as it was held.
    return { w, r: w > 0 ? reps : reps * Math.max(1, Number(s.holdSeconds) || 0) }
  })
  const clean = all.filter((s) => s.r > 0)
  const w = Math.max(...(clean.length ? clean : all).map((s) => s.w))
  const reps = all.filter((s) => s.w === w).map((s) => s.r).sort((a, b) => b - a)
  return {
    day: daysBetween(first, date), w, r: reps[0], reps,
    oneRm: Math.max(...all.map((s) => estimateOneRm(s.w, s.r))), topped: toppedOut(sets),
  }
}

/** Heavier than ever for 6+ reps, more reps at this weight, more over the same number of sets, or a record estimated 1RM. */
function isBest(s, earlier) {
  if (!(s.r > 0) || !earlier.length) return false
  if (s.r >= LOW && earlier.every((e) => s.w > e.w)) return true
  if (s.oneRm > 0 && earlier.every((e) => s.oneRm > e.oneRm)) return true
  const atLeast = earlier.filter((e) => e.w >= s.w)
  if (!atLeast.length || atLeast.some((e) => e.r > s.r)) return false
  if (atLeast.every((e) => s.r > e.r)) return true
  return atLeast.some((e) => e.reps.length >= s.reps.length) && atLeast.every((e) => {
    const count = Math.min(s.reps.length, e.reps.length), more = sum(s.reps, count) - sum(e.reps, count)
    return e.reps.length >= s.reps.length ? more > 0 : more >= 0
  })
}

/**
 * V5: the first time at a lighter weight has nothing at that weight to beat, so more reps there are a best only
 * when the estimated 1RM is one too. 55 kg x 10, then 50 kg x 12: not a best, 55 x 10 is the stronger set.
 */
const isBestV5 = (s, earlier) => isBest(s, earlier)
  && (earlier.some((e) => weightKey(e.w) === weightKey(s.w)) || earlier.every((e) => s.w > e.w) || earlier.every((e) => s.oneRm > e.oneRm))

/** Clearly weaker than usual at about the same weight. Going heavier, or much lighter, is a choice and never a slip. */
function slipped(usual, s) {
  if (s.w > usual.w || usual.w - s.w > usual.w * LIGHTER_SHARE) return false
  if (usual.w === 0) return usual.r - s.r >= 2 && s.r < usual.r * (1 - LIGHTER_SHARE)
  return judgeTopV3({ weightKg: usual.w, reps: usual.r }, { weightKg: s.w, reps: s.r }, null, usual.topped) === 'DOWN'
}

const middleOf = (three) => [...three].sort((a, b) => a.oneRm - b.oneRm || a.r - b.r)[1]

/** Days without a best before this lift turns yellow. waits: days between its bests so far. */
export function limitDays(waits) {
  if (waits.length < 3) return UNKNOWN_PACE_DAYS
  const recent = waits.slice(-PACE_BESTS)
  return Math.min(MAX_LIMIT_DAYS, Math.max(MIN_LIMIT_DAYS, PACE_FACTOR * (sum(recent, recent.length) / recent.length)))
}

/**
 * sessions: every session of one lift done one way, oldest first: [{ date, sets }].
 * Returns [{ direction, sessionsSinceBest }]; the count is null on the first log and just after a break.
 */
export const judgeV4 = (sessions) => judge(sessions, isBest)
export const judgeV5 = (sessions) => judge(sessions, isBestV5)

function judge(sessions, beats) {
  const all = sessions.map((s) => sessionOf(s, sessions[0].date))
  const waits = []
  let best = 0, countFrom = 0, back = 0
  return all.map((s, i) => {
    if (i === 0) return { direction: 'NEW', sessionsSinceBest: null }
    if (s.day - all[i - 1].day > BREAK_DAYS) countFrom = back = i
    if (beats(s, all.slice(0, i).filter((e) => s.day - e.day <= BEST_WINDOW_DAYS))) {
      if (countFrom === best) waits.push(s.day - all[best].day)
      best = countFrom = i
      return { direction: 'UP', sessionsSinceBest: 0 }
    }
    const since = i - countFrom
    const sessionsSinceBest = countFrom > best && since < MIN_SESSIONS ? null : i - best
    if (since >= 2 && i - 4 >= back) {
      const usual = middleOf(all.slice(i - 4, i - 1))
      if (slipped(usual, all[i - 1]) && slipped(usual, s)) return { direction: 'DOWN', sessionsSinceBest }
    }
    const late = since >= MIN_SESSIONS && s.day - all[countFrom].day >= limitDays(waits)
    return { direction: late ? 'HOLD' : 'SAME', sessionsSinceBest }
  })
}
