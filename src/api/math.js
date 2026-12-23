// Same rules as the backend's domain package (OneRMCalculator, FatigueCalculator,
// ProgressionRuleEngine). Used by demo mode and the 1RM calculator.

import { HIGH, LOW, weightStep } from './progression'

export const round2 = (v) => Math.round(v * 100) / 100

export function estimateOneRm(weightKg, reps) {
  if (!(weightKg > 0) || !(reps > 0)) return 0
  if (reps === 1) return round2(weightKg)
  return round2(weightKg * (1 + reps / 30))
}

/**
 * What a set counts as for progress: estimated 1RM when there is load,
 * otherwise (bodyweight) clean reps x seconds held, each rep counting as one second when no hold is logged.
 */
export function setScore(weightKg, cleanReps, holdSeconds) {
  const oneRm = estimateOneRm(weightKg, cleanReps)
  if (oneRm > 0) return oneRm
  return (Number(cleanReps) || 0) * Math.max(1, Number(holdSeconds) || 0)
}

export const SAME_THRESHOLD_PCT = 0.5

export function delta(previous, current) {
  if (previous == null) return { pct: null, direction: 'NEW' }
  if (previous === 0) return current > 0 ? { pct: 100, direction: 'UP' } : { pct: 0, direction: 'SAME' }
  const pct = round2(((current - previous) / previous) * 100)
  if (Math.abs(pct) < SAME_THRESHOLD_PCT) return { pct, direction: 'SAME' }
  return { pct, direction: pct > 0 ? 'UP' : 'DOWN' }
}

// ---- top-set judge: green / yellow / red, like for like (same rules as the backend's ProgressJudge)
export const HIGH_REPS = 12
export const LOW_REPS = 10
export const BAND_LOW_REPS_PCT = 2.5
export const BAND_MID_REPS_PCT = 4

const grams = (kg) => Math.round(kg * 1000)
const byReps = (before, now) => (now - before >= 1 ? 'UP' : now - before >= -1 ? 'SAME' : 'DOWN')

/** The heaviest set with clean reps, most clean reps at that weight. sets: [{ weightKg, reps }] (reps already clean). */
export function topSetOf(sets) {
  let top = null
  for (const s of sets) {
    const w = Number(s.weightKg) || 0
    const r = Number(s.reps) || 0
    if (r <= 0) continue
    if (!top || w > top.weightKg || (w === top.weightKg && r > top.reps)) top = { weightKg: w, reps: r }
  }
  return top
}

/**
 * previous / current: { weightKg, reps } top sets. repsAtWeight: Map of grams -> clean reps the last time
 * that weight was the top set. Returns 'NEW' | 'UP' | 'SAME' | 'DOWN'.
 */
export function judgeTop(previous, current, repsAtWeight) {
  if (!previous) return 'NEW'
  if (grams(previous.weightKg) === grams(current.weightKg)) return byReps(previous.reps, current.reps)
  const earlier = repsAtWeight?.get(grams(current.weightKg))
  if (earlier != null) return byReps(earlier, current.reps)
  const heavier = current.weightKg > previous.weightKg
  if (heavier && current.reps >= previous.reps) return 'UP'
  if (!heavier && current.reps < previous.reps) return 'DOWN'
  if (previous.reps > HIGH_REPS || current.reps > HIGH_REPS) return 'SAME'
  const before = estimateOneRm(previous.weightKg, previous.reps)
  const now = estimateOneRm(current.weightKg, current.reps)
  if (before <= 0) return now > 0 ? 'UP' : 'SAME'
  const pct = ((now - before) / before) * 100
  const band = previous.reps <= LOW_REPS && current.reps <= LOW_REPS ? BAND_LOW_REPS_PCT : BAND_MID_REPS_PCT
  if (Math.abs(pct) <= band) return 'SAME'
  return pct > 0 ? 'UP' : 'DOWN'
}
export const weightKey = grams

export const BAND_HIGH_REPS_PCT = 5

/** Every set reached the top of the rep range (12 clean reps): time to add weight. sets: [{ reps }], reps already clean. */
export function toppedOut(sets) {
  const done = sets.filter((s) => Number(s.reps) > 0)
  return done.length > 0 && done.every((s) => Number(s.reps) >= HIGH)
}

/**
 * V2 of judgeTop, same as ProgressJudge.judgeV2: moving up in weight after 12s on every set is never a slip
 * while 6 or more reps are clean, and above 12 reps only a change over 5% counts.
 */
export function judgeTopV2(previous, current, repsAtWeight, previousToppedOut) {
  if (!previous) return 'NEW'
  if (grams(previous.weightKg) === grams(current.weightKg)) return byReps(previous.reps, current.reps)
  const before = estimateOneRm(previous.weightKg, previous.reps)
  const now = estimateOneRm(current.weightKg, current.reps)
  const earlier = repsAtWeight?.get(grams(current.weightKg))
  const heavier = current.weightKg > previous.weightKg
  if (previousToppedOut && heavier && current.reps >= LOW) return now > before || (earlier != null && current.reps > earlier) ? 'UP' : 'SAME'
  if (earlier != null) return byReps(earlier, current.reps)
  if (heavier && current.reps >= previous.reps) return 'UP'
  if (!heavier && current.reps < previous.reps) return 'DOWN'
  if (before <= 0) return now > 0 ? 'UP' : 'SAME'
  const mostReps = Math.max(previous.reps, current.reps)
  const band = mostReps > HIGH_REPS ? BAND_HIGH_REPS_PCT : mostReps > LOW_REPS ? BAND_MID_REPS_PCT : BAND_LOW_REPS_PCT
  const pct = ((now - before) / before) * 100
  if (Math.abs(pct) <= band) return 'SAME'
  return pct > 0 ? 'UP' : 'DOWN'
}

/** V3: under 6 reps the app says drop one step and aim for 6. Doing that is a hold at worst, never a slip. Same as judgeV3. */
export function judgeTopV3(previous, current, repsAtWeight, previousToppedOut) {
  const direction = judgeTopV2(previous, current, repsAtWeight, previousToppedOut)
  return direction === 'DOWN' && loweredAsAdvised(previous, current) ? 'SAME' : direction
}
/** V4: the step is the lifter's own, so a stack that moves 5 kg a pin counts as one step too. stepKg: that step in kg. */
export function judgeTopV4(previous, current, repsAtWeight, previousToppedOut, stepKg = 0) {
  const direction = judgeTopV2(previous, current, repsAtWeight, previousToppedOut)
  return direction === 'DOWN' && loweredAsAdvised(previous, current, stepKg) ? 'SAME' : direction
}
function loweredAsAdvised(previous, current, stepKg = 0) {
  const drop = grams(previous.weightKg) - grams(current.weightKg)
  return previous.reps < LOW && current.reps >= LOW && drop > 0 && drop <= grams(Math.max(stepKg, weightStep(previous.weightKg)))
}

// ---- form check: only clean reps count toward 1RM, arrows and PRs
export const CLEAN_THRESHOLD_PCT = 80

/** Reps that count as progress. Blank or missing means every rep was clean. */
export function effectiveReps(reps, cleanReps) {
  const total = Number(reps) || 0
  if (cleanReps == null || cleanReps === '') return total
  return Math.min(Math.max(Number(cleanReps) || 0, 0), total)
}

export const formPct = (totalReps, cleanReps) => (totalReps > 0 ? Math.round((cleanReps * 1000) / totalReps) / 10 : null)

/** sessions: oldest first, each { topWeightKg, totalReps, cleanReps }. Returns a warning or null. */
export function egoLift(sessions) {
  const sloppy = (s) => {
    const pct = formPct(s.totalReps, s.cleanReps)
    return pct != null && pct < CLEAN_THRESHOLD_PCT
  }
  const n = sessions.length
  if (n < 2 || !sloppy(sessions[n - 1]) || !sloppy(sessions[n - 2])) return null
  const latest = sessions[n - 1]
  for (let i = n - 3; i >= 0; i--) {
    if (sloppy(sessions[i])) continue
    if (sessions[i].topWeightKg < latest.topWeightKg) {
      return {
        message: `Form has broken down for 2 sessions since the weight went up. Drop back to ${sessions[i].topWeightKg} kg and own every rep.`,
        suggestedWeightKg: sessions[i].topWeightKg,
      }
    }
    break
  }
  return { message: 'Form has broken down for 2 sessions in a row. Lower the weight until every rep is clean.', suggestedWeightKg: null }
}

// ---- fatigue (ATL 7d, CTL 28d, TSB = CTL - ATL)
const ATL_ALPHA = 1 - Math.exp(-1 / 7)
const CTL_ALPHA = 1 - Math.exp(-1 / 28)
export const SEED_DAYS = 14
export const OVERREACHING_PCT = -30

export function fatigueSeed(loads) {
  const n = Math.min(SEED_DAYS, loads.length)
  if (n === 0) return 0
  return loads.slice(0, n).reduce((a, b) => a + b, 0) / n
}

export function fatigueSeries(startAtl, startCtl, loads) {
  let atl = startAtl
  let ctl = startCtl
  return loads.map((load) => {
    atl += (load - atl) * ATL_ALPHA
    ctl += (load - ctl) * CTL_ALPHA
    return { atl, ctl, tsb: ctl - atl }
  })
}

export const tsbPercent = (atl, ctl) => (ctl < 1e-6 ? null : ((ctl - atl) / ctl) * 100)

export function fatigueStatus(atl, ctl, daysOfData) {
  const pct = tsbPercent(atl, ctl)
  if (pct == null || daysOfData < SEED_DAYS) return 'BUILDING_BASELINE'
  if (pct < OVERREACHING_PCT) return 'OVERREACHING'
  if (pct < -10) return 'FATIGUED'
  if (pct > 10) return 'FRESH'
  return 'BALANCED'
}

export const FATIGUE_MESSAGES = {
  BUILDING_BASELINE: 'Still learning your normal training load. Give it two weeks.',
  FRESH: 'You are fresher than usual. Good time to push for PRs.',
  BALANCED: 'Load matches what you are used to. Keep going.',
  FATIGUED: 'Carrying some fatigue. Normal in a hard block, watch your lifts.',
  OVERREACHING: 'Load is far above your baseline. Plan a deload.',
}

// ---- weekly volume landmarks (sets per week): MEV, MAV, MRV
export const LANDMARKS = {
  CHEST: [8, 16, 22],
  BACK: [10, 18, 25],
  SHOULDERS: [8, 16, 22],
  BICEPS: [6, 14, 20],
  TRICEPS: [6, 12, 18],
  QUADS: [8, 14, 20],
  HAMSTRINGS: [6, 12, 18],
  GLUTES: [4, 10, 16],
  CALVES: [8, 12, 20],
  ABS: [6, 16, 25],
}
export const MUSCLES = Object.keys(LANDMARKS)

export function recommend(muscle, weeklySets, avgDeltaPct, tsbPct) {
  const [mev, mav, mrv] = LANDMARKS[muscle] || [6, 12, 20]
  const done = Math.round(weeklySets)
  const deload = Math.max(1, Math.round(weeklySets * 0.6))
  const rec = (action, reason, suggestedSets) => ({ action, reason, suggestedSets })

  if (weeklySets <= 0) return rec('INCREASE', `No sets this week. Aim for at least ${mev}.`, mev)
  if (tsbPct != null && tsbPct < OVERREACHING_PCT)
    return rec('DELOAD', 'Fatigue is well above your baseline. Cut volume for a week.', deload)
  if (weeklySets > mrv) return rec('DELOAD', `Above the most you can recover from (${mrv} sets).`, mav)
  if (weeklySets < mev)
    return rec('INCREASE', `Below the minimum that drives growth (${mev} sets).`, Math.min(mev, done + 2))
  if (avgDeltaPct == null) return rec('MAINTAIN', 'Not enough history to compare yet. Repeat this week.', done)
  if (avgDeltaPct < -1) {
    if (weeklySets >= mav) return rec('DELOAD', 'Lifts dropped at high volume. Back off and recover.', deload)
    return rec('MAINTAIN', 'Lifts dipped. Hold volume and let strength come back.', done)
  }
  if (weeklySets < mav) {
    const more = Math.max(Math.ceil(weeklySets * 1.05), Math.floor(weeklySets) + 1)
    return rec('INCREASE', 'Lifts are holding or rising and you have room to recover.', Math.min(mav, more))
  }
  return rec('MAINTAIN', 'Productive volume, close to your ceiling. Push weight, not sets.', done)
}

// ---- V2 weekly volume rules (same as the backend's ProgressionRuleEngine.recommendV2)
export const DROP_THRESHOLD_V2_PCT = -3
export const RISING_THRESHOLD_V2_PCT = 1

export function recommendV2([mev, mav, mrv], weeklySets, avgDeltaPct, tsbPct) {
  const done = Math.round(weeklySets)
  const step = Math.max(1, Math.min(2, Math.round(weeklySets * 0.1)))
  const deload = Math.max(1, Math.round(weeklySets * 0.6))
  const rec = (action, reason, suggestedSets) => ({ action, reason, suggestedSets })
  if (weeklySets <= 0) return mev <= 0 ? rec('MAINTAIN', 'No direct sets needed this week.', 0) : rec('INCREASE', `No sets this week. Aim for at least ${mev}.`, mev)
  if (tsbPct != null && tsbPct < OVERREACHING_PCT) return rec('DELOAD', 'Fatigue is well above your baseline. Cut volume for a week.', deload)
  if (weeklySets > mrv) return rec('DELOAD', `Above the most you can recover from (${mrv} sets).`, mav)
  if (weeklySets < mev) return rec('INCREASE', `Below the minimum that drives growth (${mev} sets).`, Math.min(mev, done + 2))
  if (avgDeltaPct == null) return rec('MAINTAIN', 'Not enough history to compare yet. Repeat this week.', done)
  if (avgDeltaPct < DROP_THRESHOLD_V2_PCT) {
    if (weeklySets >= mav) return rec('DELOAD', 'Lifts dropped at high volume. Back off and recover.', deload)
    return rec('MAINTAIN', 'Lifts dipped. Hold volume, rest longer between sets and sleep well.', done)
  }
  if (avgDeltaPct > RISING_THRESHOLD_V2_PCT) return rec('MAINTAIN', 'Lifts are rising on this volume. Keep it and push weight.', done)
  if (weeklySets < mav) return rec('INCREASE', `Lifts have flattened and you have room to recover. Add ${step} ${step === 1 ? 'set' : 'sets'}.`, done + step)
  return rec('MAINTAIN', 'Productive volume, close to your ceiling. Push weight, not sets.', done)
}

// Shoulders are shown as one muscle but judged per delt head (rules of thumb, sets a week).
export const DELT_HEADS = ['FRONT', 'SIDE', 'REAR']
export const DELT_LANDMARKS = { FRONT: [0, 12, 22], SIDE: [8, 20, 26], REAR: [6, 16, 24] }
const DELT_LABEL = { FRONT: 'front delts', SIDE: 'side delts', REAR: 'rear delts' }

export function deltHead(exerciseName) {
  const n = (exerciseName || '').toLowerCase()
  if (n.includes('rear') || n.includes('reverse') || n.includes('face pull')) return 'REAR'
  if (n.includes('lateral') || n.includes('side raise') || n.includes('upright row') || n.includes('y raise')) return 'SIDE'
  return 'FRONT'
}
export const deltHeadAsSecondary = (category) => (category === 'PULL' ? 'REAR' : 'FRONT')

export function recommendShouldersV2(totalSets, setsByHead, avgDeltaPct, tsbPct) {
  const total = Math.round(totalSets)
  if (totalSets <= 0) return recommendV2(LANDMARKS.SHOULDERS, 0, avgDeltaPct, tsbPct)
  let mavSum = 0, mrvSum = 0
  for (const head of DELT_HEADS) {
    const sets = setsByHead[head] || 0
    const l = DELT_LANDMARKS[head]
    mavSum += l[1]; mrvSum += l[2]
    const r = recommendV2(l, sets, avgDeltaPct, tsbPct)
    if (r.action === 'DELOAD') {
      const why = tsbPct != null && tsbPct < OVERREACHING_PCT ? r.reason : `Your ${DELT_LABEL[head]} are getting more than they can recover from. Cut a few of those sets.`
      return { action: 'DELOAD', reason: why, suggestedSets: Math.max(1, total + r.suggestedSets - Math.round(sets)) }
    }
  }
  for (const head of DELT_HEADS) {
    const sets = setsByHead[head] || 0
    const mev = DELT_LANDMARKS[head][0]
    if (sets < mev) {
      const change = Math.max(1, Math.min(3, Math.ceil(mev - sets)))
      return { action: 'INCREASE', reason: `Your ${DELT_LABEL[head]} get little direct work. Add ${change} ${change === 1 ? 'set' : 'sets'} for them.`, suggestedSets: total + change }
    }
  }
  return recommendV2([0, mavSum, mrvSum], totalSets, avgDeltaPct, tsbPct)
}

// ---- dates as local YYYY-MM-DD strings; weeks run Monday to Sunday
export function iso(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
export const parseIso = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const today = () => iso(new Date())
export function addDays(isoDate, days) {
  const d = parseIso(isoDate)
  d.setDate(d.getDate() + days)
  return iso(d)
}
export function weekStartOf(isoDate) {
  const d = parseIso(isoDate)
  return addDays(isoDate, -((d.getDay() + 6) % 7))
}
export const daysBetween = (a, b) => Math.round((parseIso(b) - parseIso(a)) / 86400000)
