// Where a lift stands on Progress: the latest session's top set against the oldest of the last six.
import { num, plural } from '../format'
import { fromKg, unitNow } from '../units'
import { daysBetween } from './math'

export const RECENT = 6
/** Not done for this long: listed apart, because up or down says nothing about it any more. */
export const STALE_DAYS = 42
const MOVED = 1 // percent; under it a lift held

/** The top set of a session, from a history point or from a lift's own recent list. */
export const topSet = (p) => ({
  date: p.sessionDate, verdict: p.deltaDirection,
  kg: p.weightKg ?? p.topSetWeightKg ?? p.bestWeightKg ?? 0,
  reps: p.reps ?? p.topSetReps ?? p.bestReps ?? 0,
})

/** The last six sessions of a lift, oldest first. */
export const recentOf = (lift) => (lift.recent?.length ? lift.recent : [lift]).slice(-RECENT).map(topSet)

/** "+2.5 kg", else "−1 rep", else "Same": weight first, reps when the weight is the same. */
export function changeBetween(now, then) {
  const load = Math.round((fromKg(now.kg) - fromKg(then.kg)) * 100) / 100, reps = now.reps - then.reps
  const sign = (n) => (n > 0 ? '+' : '−')
  if (load) return `${sign(load)}${num(Math.abs(load), 2)} ${unitNow()}`
  return reps ? `${sign(reps)}${plural(Math.abs(reps), 'rep')}` : 'Same'
}
const inReps = (now, then) => `${now.reps > then.reps ? '+' : '−'}${plural(Math.abs(now.reps - then.reps), 'rep')}`

/** dir: up, same, down, or new after a single session. text: what changed since the oldest session. */
export function trendOf(sessions) {
  const now = sessions.at(-1), then = sessions[0]
  if (sessions.length < 2) return { dir: 'new', text: 'First log', pct: 0 }
  // Bodyweight has no load to compare, so a set at bodyweight counts as 75 kg against one with a plate added.
  const body = sessions.some((s) => !(s.kg > 0)) ? 75 : 0
  const strength = (s) => (body + s.kg) * (1 + s.reps / 30)
  const pct = (strength(now) / strength(then) - 1) * 100
  const best = sessions.slice(1).some((s) => s.verdict === 'UP') && now.verdict !== 'DOWN'
  // Seconds held aren't in the set, only in the verdicts.
  if (sessions.every((s) => !(s.kg > 0) && s.reps === then.reps)) {
    return best ? { dir: 'up', text: 'New best', pct: MOVED } : now.verdict === 'DOWN' ? { dir: 'down', text: 'Down', pct: -MOVED } : { dir: 'same', text: 'Same', pct: 0 }
  }
  // More weight for fewer reps, and the app called it a best on the way: that is up, not down.
  const dir = pct > MOVED || (now.kg > then.kg && best) ? 'up' : pct < -MOVED ? 'down' : 'same'
  if (dir === 'same') return { dir, text: 'Same', pct }
  // The words follow the colour: lighter for more reps reads "+3 reps", heavier for far fewer "−5 reps".
  const against = dir === 'up' ? now.kg < then.kg : now.kg > then.kg
  return { dir, text: against ? inReps(now, then) : changeBetween(now, then), pct }
}

/** Green for a new best, red only for the latest session of a lift that is down. */
export const dotTone = (sessions, i, dir) => (sessions[i].verdict === 'UP' ? 'up' : i === sessions.length - 1 && dir === 'down' ? 'down' : 'plain')

/** Heights for the line, 0 to 1: a heavier set is always higher, and at the same weight more reps are. */
export function heights(sessions) {
  const loads = [...new Set(sessions.map((s) => s.kg))].sort((a, b) => a - b), reps = sessions.map((s) => s.reps)
  const least = Math.min(...reps), range = Math.max(...reps) - least
  const step = loads.length > 1 ? Math.min(...loads.slice(1).map((v, i) => v - loads[i])) : 0
  const values = sessions.map((s) => (step ? s.kg + (range ? ((s.reps - least) / range) * step * 0.8 : 0) : s.reps))
  const lo = Math.min(...values), hi = Math.max(...values)
  const span = step ? hi - lo : Math.max(hi - lo, 4) // one rep up or down is a small step, not a cliff
  return values.map((v) => (span ? 0.5 + (v - (lo + hi) / 2) / span : 0.5))
}

/** Every lift in its group, the biggest move first. */
export function groupLifts(lifts, date) {
  const groups = { down: [], same: [], up: [], new: [], stale: [] }
  for (const lift of lifts || []) {
    const sessions = recentOf(lift), trend = trendOf(sessions)
    groups[daysBetween(lift.sessionDate, date) > STALE_DAYS ? 'stale' : trend.dir].push({ lift, sessions, trend })
  }
  for (const key of ['down', 'same', 'up']) groups[key].sort((a, b) => Math.abs(b.trend.pct) - Math.abs(a.trend.pct))
  return groups
}
