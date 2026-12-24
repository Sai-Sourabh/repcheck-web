// "Beat this": what to aim for today, set by set, from what you did last time.
// Rep range is 6 to 12. Under 6 reps: the weight is too heavy, drop it.
// Under 12: same weight, one more rep. 12 on every set: add weight and start again at 6.

import { fromKg, nearestLoad, stepWeight, unitNow } from '../units'

export { weightStep } from '../units'

export const LOW = 6
export const HIGH = 12

const n = (v) => (v === '' || v == null ? 0 : Number(v) || 0)
const effective = (s) => (s.cleanReps === '' || s.cleanReps == null ? n(s.reps) : Math.min(n(s.reps), n(s.cleanReps)))
/** "82.5 kg", or "180 lbs" for someone who trains in pounds. */
const load = (w) => `${Number(fromKg(w).toFixed(2))} ${unitNow()}`

/** "10 kg × 11, 11, 10", grouping sets that share a weight: "82.5 kg × 6, 6, 6 and 80 kg × 6". */
export function setsLine(list) {
  const groups = []
  for (const x of list) {
    const key = x.h ? 'hold' : x.w
    const g = groups.at(-1)
    if (g && g.key === key) g.items.push(x); else groups.push({ key, items: [x] })
  }
  return groups.map((g) => g.key === 'hold' ? `${g.items.map((x) => x.h).join(', ')} s`
    : g.key > 0 ? `${load(g.key)} × ${g.items.map((x) => x.r).join(', ')}`
    : `${g.items.map((x) => x.r).join(', ')} reps`).join(' and ')
}

const list = (ids) => (ids.length === 1 ? `set ${ids[0]}` : `sets ${ids.slice(0, -1).join(', ')} and ${ids.at(-1)}`)

/**
 * Today's target from last time's sets. Returns null the first time. Pin-loaded lifts move by the pin step from Settings.
 * { kind: 'rep' | 'weight' | 'lower' | 'hold',
 *   sets: [{ weightKg, reps, holdSeconds }],
 *   rows: [{ set, text, change }],   // one line per set, change is '' when it's the same as last time
 *   headline, detail }
 */
export function nextTarget(lastSets, { equipment } = {}) {
  const sets = (lastSets || []).map((s) => ({ w: n(s.weightKg), r: effective(s), h: n(s.holdSeconds) })).filter((s) => s.r > 0)
  if (!sets.length) return null
  const out = (xs) => xs.map((s) => ({ weightKg: s.w, reps: s.r, holdSeconds: s.h || null }))
  const done = (kind, next, change, headline, detail) => ({
    kind, sets: out(next), headline, detail, last: setsLine(sets), now: setsLine(next),
    rows: next.map((s, i) => ({
      set: i + 1,
      text: s.h && kind === 'hold' ? `${s.h} s` : s.w > 0 ? `${load(s.w)} × ${s.r}` : `${s.r} reps`,
      change: change(s, sets[i]),
    })),
  })

  // Holds (planks, back extension holds): five seconds more on every set.
  if (sets.every((s) => s.h > 0)) {
    const next = sets.map((s) => ({ ...s, h: s.h + 5 }))
    return done('hold', next, () => '+5 s', 'Hold 5 seconds longer', 'Five seconds more on every set.')
  }

  // Bodyweight: one more rep on every set.
  if (sets.every((s) => s.w === 0)) {
    const next = sets.map((s) => ({ ...s, r: s.r + 1 }))
    return done('rep', next, () => '+1 rep', 'One more rep on every set', 'Same as last time, plus one rep on each set.')
  }

  // Too heavy: any weighted set under 6 clean reps drops one step and aims for 6.
  const heavy = sets.map((s, i) => (s.w > 0 && s.r < LOW ? i + 1 : 0)).filter(Boolean)
  if (heavy.length) {
    const next = sets.map((s) => (s.w > 0 && s.r < LOW ? { ...s, w: stepWeight(s.w, -1, equipment), r: LOW } : s))
    const first = next[heavy[0] - 1]
    return done('lower', next, (s, p) => (s.w < p.w ? `was ${load(p.w)}` : ''),
      `Lower the weight on ${list(heavy)}`,
      `Under ${LOW} reps is too heavy. Use ${load(first.w)} and get at least ${LOW} reps.`)
  }

  // Every set at 12 or more: add weight and start again at 6.
  const top = Math.max(...sets.map((s) => s.w))
  if (sets.every((s) => s.r >= HIGH)) {
    const w = stepWeight(top, 1, equipment)
    const next = sets.map((s) => ({ ...s, w, r: LOW }))
    return done('weight', next, () => '', `Go up to ${load(w)}`,
      `You did ${HIGH} reps on every set. Add weight and aim for ${LOW} or more.`)
  }

  // One more rep on every set that's under 12.
  const up = sets.map((s, i) => (s.r < HIGH ? i + 1 : 0)).filter(Boolean)
  const same = (s) => (s.w > 0 ? { ...s, w: nearestLoad(s.w, equipment) } : s)
  const next = sets.map((s) => (s.r < HIGH ? { ...same(s), r: s.r + 1 } : same(s)))
  return done('rep', next, (s, p) => (s.r > p.r ? '+1 rep' : ''),
    up.length === sets.length ? 'One more rep on every set' : `One more rep on ${list(up)}`,
    `Same weight. ${HIGH} reps on every set means add weight.`)
}
