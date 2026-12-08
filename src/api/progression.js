// "Beat this": what to aim for today, set by set, from what you did last time.
// Rep range is 6 to 12. Under 6 reps: the weight is too heavy, drop it.
// Under 12: same weight, one more rep. 12 on every set: add weight and start again at 6.

export const LOW = 6
export const HIGH = 12

const n = (v) => (v === '' || v == null ? 0 : Number(v) || 0)
const effective = (s) => (s.cleanReps === '' || s.cleanReps == null ? n(s.reps) : Math.min(n(s.reps), n(s.cleanReps)))
const kg = (w) => `${Number(w.toFixed(2))}`

/** The smallest sensible jump: 2.5 kg on most lifts, less on light dumbbells and cables. */
export function weightStep(w) {
  return w >= 20 ? 2.5 : w >= 8 ? 2 : 1
}

const list = (ids) => (ids.length === 1 ? `set ${ids[0]}` : `sets ${ids.slice(0, -1).join(', ')} and ${ids.at(-1)}`)

/**
 * Today's target from last time's sets. Returns null the first time.
 * { kind: 'rep' | 'weight' | 'lower' | 'hold',
 *   sets: [{ weightKg, reps, holdSeconds }],
 *   rows: [{ set, text, change }],   // one line per set, change is '' when it's the same as last time
 *   headline, detail }
 */
export function nextTarget(lastSets) {
  const sets = (lastSets || []).map((s) => ({ w: n(s.weightKg), r: effective(s), h: n(s.holdSeconds) })).filter((s) => s.r > 0)
  if (!sets.length) return null
  const out = (xs) => xs.map((s) => ({ weightKg: s.w, reps: s.r, holdSeconds: s.h || null }))
  const done = (kind, next, change, headline, detail) => ({
    kind, sets: out(next), headline, detail,
    rows: next.map((s, i) => ({
      set: i + 1,
      text: s.h && kind === 'hold' ? `${s.h} s` : s.w > 0 ? `${kg(s.w)} kg × ${s.r}` : `${s.r} reps`,
      change: change(s, sets[i]),
    })),
  })

  // Holds (planks, back extension holds): five seconds more on every set.
  if (sets.every((s) => s.h > 0)) {
    const next = sets.map((s) => ({ ...s, h: s.h + 5 }))
    return done('hold', next, () => '+5 s', 'Hold 5 seconds longer', 'Five seconds more on every set.')
  }

  // Bodyweight: one more rep on the set that had the fewest.
  if (sets.every((s) => s.w === 0)) {
    const i = sets.reduce((best, s, k) => (s.r < sets[best].r ? k : best), 0)
    const next = sets.map((s, k) => (k === i ? { ...s, r: s.r + 1 } : s))
    return done('rep', next, (s, p) => (s.r > p.r ? '+1 rep' : ''), `One more rep on set ${i + 1}`, 'Match the other sets.')
  }

  // Too heavy: any weighted set under 6 clean reps drops one step and aims for 6.
  const heavy = sets.map((s, i) => (s.w > 0 && s.r < LOW ? i + 1 : 0)).filter(Boolean)
  if (heavy.length) {
    const next = sets.map((s) => (s.w > 0 && s.r < LOW ? { ...s, w: Math.max(0, s.w - weightStep(s.w)), r: LOW } : s))
    const first = next[heavy[0] - 1]
    return done('lower', next, (s, p) => (s.w < p.w ? `was ${kg(p.w)} kg` : ''),
      `Lower the weight on ${list(heavy)}`,
      `Under ${LOW} reps is too heavy. Use ${kg(first.w)} kg and get at least ${LOW} reps.`)
  }

  // Every set at 12 or more: add weight and start again at 6.
  const top = Math.max(...sets.map((s) => s.w))
  if (sets.every((s) => s.r >= HIGH)) {
    const w = top + weightStep(top)
    const next = sets.map((s) => ({ ...s, w, r: LOW }))
    return done('weight', next, () => '', `Go up to ${kg(w)} kg`,
      `You did ${HIGH} reps on every set. Add weight and aim for ${LOW} or more.`)
  }

  // One more rep on the first set that's under 12.
  const i = sets.findIndex((s) => s.r < HIGH)
  const next = sets.map((s, k) => (k === i ? { ...s, r: s.r + 1 } : s))
  return done('rep', next, (s, p) => (s.r > p.r ? '+1 rep' : ''), `One more rep on set ${i + 1}`,
    `Same weight. Match last time on the other sets. ${HIGH} reps on every set means add weight.`)
}
