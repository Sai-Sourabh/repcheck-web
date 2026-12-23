// What the workout page knows about one exercise: last time, today's target, and the numbers each set shows.
import { nextTarget, setsLine } from '../api/progression'
import { delta, effectiveReps, judgeTopV4, setScore, toppedOut, topSetOf, weightKey } from '../api/math'
import { gripsFor, gripsToday, isUnilateral, lastByVariant, variantKey } from '../api/variants'
import { HOLD_EXERCISES } from '../api/catalog'
import { stepKg } from '../units'

// Bodyweight lifts: an empty weight means bodyweight, a number means extra plates.
export const isBodyweight = (exercise) => exercise?.equipment === 'BODYWEIGHT' || HOLD_EXERCISES.has(exercise?.name)
const blank = (v) => v === '' || v == null
export const weightOf = (set) => (blank(set.weightKg) ? 0 : Number(set.weightKg) || 0)
export const holdOf = (set) => (Number(set.holdSeconds) > 0 ? Number(set.holdSeconds) : 0)
export const filled = (set, bw = false) => Number(set.reps) > 0 && (bw || !blank(set.weightKg)) && weightOf(set) >= 0
export const cleanOf = (set) => effectiveReps(set.reps, set.cleanReps)
export const formBroke = (set, bw = false) => filled(set, bw) && cleanOf(set) < Number(set.reps)
// Hold time shows for back extensions, planks and the like, or when the lifter turns it on.
export const holdShown = (entry, exercise) => entry.hold ?? (HOLD_EXERCISES.has(exercise?.name) || entry.sets.some((s) => holdOf(s) > 0))

const DEFAULT_REPS = 10

/**
 * The numbers each set shows, ready to log: what was typed, else today's target.
 * Lift something other than the target and the sets after it take that weight and those reps; go back to the
 * target and so do they. aims: the target of each set, or undefined the first time. keys: how each set is done
 * (grip, one side), because a weight only carries to sets done the same way.
 */
export function shownSets(sets, aims, keys, firstReps = DEFAULT_REPS) {
  const latest = new Map()
  return sets.map((set, i) => {
    const aim = aims[i], before = latest.get(keys[i])
    const from = before && (before.changed || !aim) ? before : aim
    const shown = {
      weightKg: !blank(set.weightKg) ? String(set.weightKg) : weightOf(from || {}) > 0 ? String(from.weightKg) : '',
      reps: !blank(set.reps) ? String(set.reps) : String(from?.reps || firstReps),
      holdSeconds: !blank(set.holdSeconds) ? String(set.holdSeconds) : aim?.holdSeconds ? String(aim.holdSeconds) : '',
    }
    if (set.done) latest.set(keys[i], { ...shown, changed: !aim || weightKey(weightOf(shown)) !== weightKey(aim.weightKg || 0) })
    return shown
  })
}

/** Weighted lifts: like-for-like top set (judgeTopV4). Bodyweight: clean reps x hold, as before. */
function liveDelta(own, doneSets, before, best, equipment) {
  const d = delta(before, best)
  const nowTop = topSetOf(doneSets.map((s) => ({ weightKg: weightOf(s), reps: cleanOf(s) })))
  const lastSets = own.sets.map((s) => ({ weightKg: s.weightKg, reps: effectiveReps(s.reps, s.cleanReps) }))
  const lastTop = topSetOf(lastSets)
  if (!nowTop || nowTop.weightKg <= 0 || !lastTop || lastTop.weightKg <= 0) return d
  const repsAtWeight = new Map((own.topSets || []).map((t) => [weightKey(t.weightKg), t.reps]))
  return { ...d, direction: judgeTopV4(lastTop, nowTop, repsAtWeight, toppedOut(lastSets), stepKg(lastTop.weightKg, equipment)) }
}

/** Lighter top set than last time but more reps: the lifter adjusted to the day. */
function wentLighterForMore(own, doneSets) {
  const nowTop = topSetOf(doneSets.map((s) => ({ weightKg: weightOf(s), reps: cleanOf(s) })))
  const lastTop = topSetOf(own.sets.map((s) => ({ weightKg: s.weightKg, reps: effectiveReps(s.reps, s.cleanReps) })))
  return !!nowTop && !!lastTop && nowTop.weightKg > 0 && nowTop.weightKg < lastTop.weightKg && nowTop.reps > lastTop.reps
}

/** Everything the page shows for one exercise. entry: the draft's, previous: last time's sets from the server. */
export function readExercise(entry, exercise, previous) {
  const bw = isBodyweight(exercise), showHold = holdShown(entry, exercise)
  const counted = (set) => (showHold ? set : { ...set, holdSeconds: '' })
  const scoreOf = (set) => setScore(weightOf(set), cleanOf(set), holdOf(counted(set)))

  // Every grip, and one side at a time, is its own lift: own last time, own target, own arrow.
  const gripOptions = gripsFor(exercise)
  const unilateral = isUnilateral(entry, exercise, previous)
  const grips = gripsToday(entry, exercise, previous)
  const keys = entry.sets.map((_, i) => variantKey({ grip: grips[i], unilateral }))
  const last = lastByVariant(previous)
  // Sets from before grips were logged guide the first session with a grip, but give no arrow.
  const ungripped = [...last.values()].every((v) => !v.grip) ? last.get(variantKey({ unilateral })) : null
  const lines = [...new Map(keys.map((key, i) => [key, grips[i]]))].map(([key, grip]) => {
    const own = last.get(key), guide = own ? null : ungripped
    const doneSets = entry.sets.filter((s, i) => keys[i] === key && s.done && filled(s, bw))
    // The live arrow only credits clean reps (and holds), same as the saved result will.
    const best = Math.max(0, ...doneSets.map(scoreOf))
    const before = own ? Math.max(0, ...own.sets.map((s) => setScore(s.weightKg, effectiveReps(s.reps, s.cleanReps), s.holdSeconds))) : null
    return {
      key, grip, own, guide,
      live: own && best > 0 ? liveDelta(own, doneSets, before, best, exercise?.equipment) : null,
      autoregulated: own && best > 0 ? wentLighterForMore(own, doneSets) : false,
      target: own || guide ? nextTarget((own || guide).sets, { equipment: exercise?.equipment }) : null,
    }
  })
  const aims = keys.map((key, i) => {
    const target = lines.find((l) => l.key === key)?.target
    return target?.sets[Math.min(keys.slice(0, i).filter((k) => k === key).length, target.sets.length - 1)]
  })
  const done = entry.sets.filter((s) => s.done && filled(s, bw))
  const single = lines.length === 1 && !lines[0].grip ? lines[0] : null
  return {
    bw, showHold, unilateral, grips, lines, single, gripOptions: unilateral ? [] : gripOptions,
    // A plank is one long rep.
    shown: shownSets(entry.sets, aims, keys, exercise?.name === 'Plank' ? 1 : DEFAULT_REPS),
    now: entry.sets.findIndex((s) => !s.done),
    done, finished: entry.sets.length > 0 && done.length === entry.sets.length,
    live: lines.length === 1 ? lines[0].live : null,
    autoregulated: lines.some((l) => l.autoregulated),
    lastLine: single?.target?.last || null,
    doneLine: done.length ? setsLine(done.map((s) => ({ w: weightOf(s), r: Number(s.reps), h: showHold ? holdOf(s) : 0 }))) : '',
  }
}
