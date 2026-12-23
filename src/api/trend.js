// Plain-language trends for the home page: no 1RM, just weight x reps and what changed.
import { num, weight } from '../format'
import { fromKg, unitNow } from '../units'

// Home page lifts. The first name the lifter has logged wins, so a bench day on
// dumbbells still shows up when there is no barbell bench yet.
export const BIG_THREE = [
  { key: 'bench', title: 'Bench press', names: ['Barbell Bench Press', 'Dumbbell Bench Press', 'Smith Machine Bench Press'], match: /bench press/i, avoid: /close grip/i },
  { key: 'squat', title: 'Squat', names: ['Back Squat', 'Smith Machine Squat', 'Front Squat', 'Hack Squat'], match: /squat/i, avoid: /split|sissy|goblet/i },
  { key: 'pullup', title: 'Pull-ups', names: ['Pull Up', 'Chin Up', 'Neutral Grip Pull Up', 'Assisted Pull Up'], match: /pull ?up|chin ?up/i, avoid: null },
]

export function pickLift(lifts, group) {
  for (const name of group.names) {
    const hit = lifts.find((l) => l.exerciseName === name)
    if (hit) return hit
  }
  const others = lifts
    .filter((l) => group.match.test(l.exerciseName) && !(group.avoid && group.avoid.test(l.exerciseName)))
    .sort((a, b) => (a.sessionDate < b.sessionDate ? 1 : -1))
  return others[0] || null
}

/** The lift shown in a big-three slot: your pick if you made one, else the default match. */
export function liftFor(lifts, group, chosen) {
  const picked = chosen && lifts.find((l) => l.exerciseId === chosen)
  return picked || pickLift(lifts, group)
}

/** The big-three slots with nothing logged for them yet. While there are any, Today leaves the big three out. */
export const missingLifts = (lifts, chosen) => BIG_THREE.filter((group) => !liftFor(lifts, group, chosen?.[group.key]))

/** The last six top sets, which come with the lift. The newest one also knows its verdict in full. */
export function recentPoints(lift) {
  const points = (lift?.recent || []).map((r) => ({ sessionDate: r.sessionDate, bestWeightKg: r.weightKg, bestReps: r.reps, deltaDirection: r.deltaDirection }))
  if (!points.length) return lift ? [lift] : []
  return [...points.slice(0, -1), { ...points.at(-1), deltaPct: lift.deltaPct, sessionsSinceBest: lift.sessionsSinceBest }]
}

/** "80 kg × 6", or "BW × 12" for a bodyweight set. */
export function setLabel(point) {
  return point.bestWeightKg > 0 ? `${weight(point.bestWeightKg)} × ${point.bestReps}` : `BW × ${point.bestReps}`
}

/** What changed since the session before, in weight first and reps when the weight is the same. */
export function changeText(latest, previous) {
  if (!previous) return 'First time logged'
  const kgDiff = Math.round((fromKg(latest.bestWeightKg) - fromKg(previous.bestWeightKg)) * 100) / 100
  const repDiff = latest.bestReps - previous.bestReps
  const sign = (n) => (n > 0 ? '+' : '−')
  const kgPart = kgDiff !== 0 ? `${sign(kgDiff)}${num(Math.abs(kgDiff))} ${unitNow()}` : ''
  const repPart = repDiff !== 0 ? `${sign(repDiff)}${Math.abs(repDiff)} ${Math.abs(repDiff) === 1 ? 'rep' : 'reps'}` : ''
  // More weight usually means fewer reps; only mention reps alongside weight when they moved against it.
  const parts = kgPart && repPart && Math.sign(kgDiff) !== Math.sign(repDiff) ? [kgPart, repPart] : [kgPart || repPart]
  if (!parts[0]) return 'Same as last time'
  return `${parts.join(', ')} vs last time`
}

/** What changed, in words that fit the colour: a best that isn't more kg or reps on the top set still says so. */
export function changeLabel(latest, previous) {
  const change = changeText(latest, previous).replace(' vs last time', '')
  if (!previous) return change
  if (latest.deltaDirection === 'UP' && (change === 'Same as last time' || latest.deltaPct <= 0)) return 'New best'
  if (latest.deltaDirection === 'DOWN' && latest.deltaPct >= 0) return 'Still down'
  return change
}

/** From here on it is worth saying how long ago the best was, in plain text, before any colour. */
export const NOTICE_SESSIONS = 3

/** Where the lift stands, or '' when there is nothing to say. */
export function standing({ deltaDirection, sessionsSinceBest } = {}) {
  if (deltaDirection === 'UP') return 'New best'
  if (deltaDirection === 'DOWN') return 'Down two sessions in a row'
  return sinceBest({ sessionsSinceBest })
}
export const sinceBest = ({ sessionsSinceBest }) => (sessionsSinceBest >= NOTICE_SESSIONS ? `${sessionsSinceBest} sessions since your best` : '')
