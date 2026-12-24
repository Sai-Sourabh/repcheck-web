// Where a lift stands on Progress: the latest session's top set against the oldest of the last six.
import { num, plural } from '../format'
import { fromKg, unitNow } from '../units'
import { daysBetween, judgeTopV2 } from './math'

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
/** The same with room to say it all: "−5 kg, +2 reps" when weight was traded for reps. */
export const changeInFull = (now, then) => (traded(now, then) ? `${changeBetween(now, then)}, ${inReps(now, then)}` : changeBetween(now, then))
const traded = (now, then) => (now.kg - then.kg) * (now.reps - then.reps) < 0
const inReps = (now, then) => `${now.reps > then.reps ? '+' : '−'}${plural(Math.abs(now.reps - then.reps), 'rep')}`

/** Weight and reps as one number. Bodyweight has no load, so there it counts as 75 kg against a set with a plate added. */
function strengthIn(sessions) {
  const body = sessions.some((s) => !(s.kg > 0)) ? 75 : 0
  return (s) => (body + s.kg) * (1 + s.reps / 30)
}

/** dir: up, same, down, or new after a single session. text: what changed since the oldest session. */
export function trendOf(sessions) {
  const now = sessions.at(-1), then = sessions[0]
  if (sessions.length < 2) return { dir: 'new', text: 'First log', pct: 0 }
  const strength = strengthIn(sessions), pct = (strength(now) / strength(then) - 1) * 100
  const best = sessions.slice(1).some((s) => s.verdict === 'UP') && now.verdict !== 'DOWN'
  // Seconds held aren't in the set, only in the verdicts.
  if (sessions.every((s) => !(s.kg > 0) && s.reps === then.reps)) {
    return best ? { dir: 'up', text: 'New best', pct: MOVED } : now.verdict === 'DOWN' ? { dir: 'down', text: 'Down', pct: -MOVED } : { dir: 'same', text: 'Same', pct: 0 }
  }
  // More weight for fewer reps, and the app called it a best on the way: that is up, not down.
  // Weight traded for reps, or the other way: the estimate is rough there, so a small gap is no change.
  const level = then.kg > 0 && now.kg > 0 && traded(now, then) && !(best && now.verdict === 'UP') && judgeTopV2({ weightKg: then.kg, reps: then.reps }, { weightKg: now.kg, reps: now.reps }) === 'SAME'
  const dir = now.kg > then.kg && best ? 'up' : level ? 'same' : pct > MOVED ? 'up' : pct < -MOVED ? 'down' : 'same'
  if (dir === 'same') return { dir, text: now.kg === then.kg && now.reps === then.reps ? 'Same' : 'About even', pct }
  // The words follow the colour: lighter for more reps reads "+3 reps", heavier for far fewer "−5 reps".
  const against = dir === 'up' ? now.kg < then.kg : now.kg > then.kg
  return { dir, text: against ? inReps(now, then) : changeBetween(now, then), pct }
}

/** Green for a new best, red only for the latest session of a lift that is down. */
export const dotTone = (sessions, i, dir) => (sessions[i].verdict === 'UP' ? 'up' : i === sessions.length - 1 && dir === 'down' ? 'down' : 'plain')

/** Heights 0 to 1 by weight first: a heavier set is always higher, and at the same weight more reps are. */
function byWeight(sessions) {
  const loads = [...new Set(sessions.map((s) => s.kg))].sort((a, b) => a - b), reps = sessions.map((s) => s.reps)
  const least = Math.min(...reps), range = Math.max(...reps) - least
  const step = loads.length > 1 ? Math.min(...loads.slice(1).map((v, i) => v - loads[i])) : 0
  const values = sessions.map((s) => (step ? s.kg + (range ? ((s.reps - least) / range) * step * 0.8 : 0) : s.reps))
  const lo = Math.min(...values), hi = Math.max(...values)
  const span = step ? hi - lo : Math.max(hi - lo, 4) // one rep up or down is a small step, not a cliff
  return centred(values, span)
}
const centred = (values, span) => { const mid = (Math.min(...values) + Math.max(...values)) / 2; return values.map((v) => (span ? 0.5 + (v - mid) / span : 0.5)) }
function byStrength(sessions) {
  const values = sessions.map(strengthIn(sessions)), lo = Math.min(...values), hi = Math.max(...values)
  return centred(values, Math.max(hi - lo, hi * 0.08))
}

/** How often a line says the opposite of the colours: falling into a new best, or ending on the wrong side. */
function clashes(line, sessions) {
  const { dir } = trendOf(sessions), moved = line.at(-1) - line[0]
  return sessions.filter((s, i) => i > 0 && s.verdict === 'UP' && line[i] <= line[i - 1]).length
    + ((dir === 'up' && moved <= 0) || (dir === 'down' && moved >= 0) || (dir === 'same' && Math.abs(moved) > 0.5) ? 1 : 0)
}

/**
 * Heights for the line, 0 to 1. Weight first, as the labels read. When that would draw a new best as a drop
 * (lighter, but so many more reps that the set is stronger) the line goes by strength instead.
 */
export function heights(sessions) {
  const line = byWeight(sessions), wrong = clashes(line, sessions)
  if (!wrong) return line
  const other = byStrength(sessions)
  return clashes(other, sessions) < wrong ? other : line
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
