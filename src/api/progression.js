// "Beat this": what to aim for today, from what you did last time.
// Double progression: same weight, one more rep, until every set at that weight reaches the
// top of the rep range; then add a small amount of weight and go back to the bottom of the range.

const n = (v) => (v === '' || v == null ? 0 : Number(v) || 0)
const effective = (s) => (s.cleanReps === '' || s.cleanReps == null ? n(s.reps) : Math.min(n(s.reps), n(s.cleanReps)))
const kg = (w) => `${Number(w.toFixed(2))}`

/** "40 kg × 12" when every set is the same, else "82.5 kg × 6, 6, 6, 4". */
function repsHeadline(sets, top) {
  const reps = sets.filter((s) => s.w === top).map((s) => s.r)
  return `${kg(top)} kg × ${new Set(reps).size === 1 ? reps[0] : reps.join(', ')}`
}

/** The smallest sensible jump: 2.5 kg on most lifts, less on light dumbbells and cables. */
export function weightStep(w) {
  return w >= 20 ? 2.5 : w >= 8 ? 2 : 1
}

/** Rep range from the plan's target reps: 12 -> 8 to 12. Free workouts use 8 to 12. */
export function repRange(targetReps) {
  const upper = Math.max(5, Number(targetReps) || 12)
  return { lower: Math.max(3, upper - 4), upper }
}

/**
 * Today's target from last time's sets. Returns null the first time.
 * { kind: 'rep' | 'weight' | 'hold', sets: [{ weightKg, reps, holdSeconds }], headline, detail }
 */
export function nextTarget(lastSets, { targetReps } = {}) {
  const sets = (lastSets || []).map((s) => ({ w: n(s.weightKg), r: effective(s), h: n(s.holdSeconds) })).filter((s) => s.r > 0)
  if (!sets.length) return null
  const { lower, upper } = repRange(targetReps)
  const top = Math.max(...sets.map((s) => s.w))
  const out = (list) => list.map((s) => ({ weightKg: s.w, reps: s.r, holdSeconds: s.h || null }))

  // Holds (planks, back extension holds): five seconds more on every set.
  if (sets.every((s) => s.h > 0)) {
    const next = sets.map((s) => ({ ...s, h: s.h + 5 }))
    return { kind: 'hold', sets: out(next), headline: `${next[0].h} s hold`, detail: 'Five seconds longer on every set.' }
  }

  // Bodyweight: one more rep on the set that had the fewest.
  if (top === 0) {
    const i = sets.reduce((best, s, k) => (s.r < sets[best].r ? k : best), 0)
    const next = sets.map((s, k) => (k === i ? { ...s, r: s.r + 1 } : s))
    return { kind: 'rep', sets: out(next), headline: `${next[i].r} reps`, detail: `One more rep on set ${i + 1}.` }
  }

  const atTop = sets.filter((s) => s.w === top)
  if (atTop.every((s) => s.r >= upper)) {
    const w = top + weightStep(top)
    const next = sets.map((s) => ({ ...s, w, r: lower }))
    return {
      kind: 'weight', sets: out(next), headline: `${kg(w)} kg × ${lower}`,
      detail: `You hit ${upper} on every set at ${kg(top)} kg. Add weight and build back up from ${lower} reps.`,
    }
  }

  // One more rep on the first set at the top weight that's still below the top of the range.
  const i = sets.findIndex((s) => s.w === top && s.r < upper)
  const next = sets.map((s, k) => (k === i ? { ...s, r: s.r + 1 } : s))
  return {
    kind: 'rep', sets: out(next), headline: repsHeadline(next, top),
    detail: `Same weight, one more rep on set ${i + 1}. At ${upper} reps on every set, add weight.`,
  }
}
