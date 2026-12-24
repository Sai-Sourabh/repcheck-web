// How a set was done: cable grip (attachment and width) and one side at a time.
// Sets are only compared with sets done the same way. Same rules as SetVariant on the server.
export const GRIPS = [
  ['BAR_CLOSE', 'Bar close'], ['BAR_REGULAR', 'Bar regular'], ['BAR_WIDE', 'Bar wide'],
  ['MAG_CLOSE', 'MAG close'], ['MAG_REGULAR', 'MAG regular'], ['MAG_WIDE', 'MAG wide'],
]
const NAMES = Object.fromEntries(GRIPS)
export const gripName = (grip) => NAMES[grip] || null

/** Grips to choose from: two-handed cable pulldowns and rows. A close or wide grip exercise keeps its width. */
export function gripsFor(exercise) {
  const name = exercise?.name || ''
  if (exercise?.equipment !== 'CABLE' || !/pulldown|\brow\b/i.test(name) || /single|one arm|straight arm|upright/i.test(name)) return []
  const width = /close/i.test(name) ? '_CLOSE' : /wide/i.test(name) ? '_WIDE' : ''
  return GRIPS.filter(([id]) => id.endsWith(width))
}

const SIDED = new Set(['DUMBBELL', 'KETTLEBELL', 'CABLE', 'BAND', 'PIN_LOADED', 'PLATE_LOADED', 'MACHINE'])
// Already done one side at a time, so there is nothing to switch.
const ALWAYS_ONE_SIDE = /single|one arm|one leg|concentration|split squat|lunge|step up|cross body|glute kickback|^cable kickback|cable hip abduction/i
const NEEDS_BOTH_SIDES = /pullover|squeeze|squat|russian|woodchopper|pallof|crunch|pull through|adductor|hip abduction|assisted|\bdip\b|romanian|deadlift/i
export const canUnilateral = (exercise) =>
  SIDED.has(exercise?.equipment) && !ALWAYS_ONE_SIDE.test(exercise.name) && !NEEDS_BOTH_SIDES.test(exercise.name)

/** Times the logged weight is moved per rep. Dumbbells are logged per hand either way. */
export const sidesOf = (unilateral, equipment) => (unilateral && equipment !== 'DUMBBELL' ? 2 : 1)

export const variantKey = (v) => `${v?.grip || ''}|${v?.unilateral ? 1 : 0}`
/** "MAG close", "Unilateral", or null for a plain set. */
export const variantLabel = (v) => [gripName(v?.grip), v?.unilateral ? 'Unilateral' : null].filter(Boolean).join(', ') || null

/** The last time for each variant: key -> { grip, unilateral, sessionDate, sets }. */
export function lastByVariant(previous) {
  const map = new Map()
  if (!previous) return map
  if (previous.variants) {
    for (const v of previous.variants) map.set(variantKey(v), v)
    return map
  }
  for (const s of previous.sets) {
    const key = variantKey(s)
    if (!map.has(key)) map.set(key, { grip: s.grip || null, unilateral: !!s.unilateral, sessionDate: previous.sessionDate, sets: [] })
    map.get(key).sets.push(s)
  }
  return map
}

/** One side at a time: what was switched on, else how it was done last time. */
export const isUnilateral = (entry, exercise, previous) =>
  canUnilateral(exercise) && (entry.unilateral ?? (!!previous?.sets?.length && previous.sets.every((s) => s.unilateral)))

/** The grip of each set today: the one picked, else the same set last time, else the set above. */
export function gripsToday(entry, exercise, previous) {
  const allowed = gripsFor(exercise).map(([id]) => id)
  if (!allowed.length || isUnilateral(entry, exercise, previous)) return entry.sets.map(() => null)
  const out = []
  entry.sets.forEach((s, i) => {
    const grip = s.grip || previous?.sets?.[i]?.grip || out[i - 1] || null
    out.push(allowed.includes(grip) ? grip : null)
  })
  return out
}
