import { DELT_HEADS, DELT_LANDMARKS } from './math'

// Same rules as the backend's MuscleParts: parts are told apart by exercise name, only to write a note.
export const MIN_SETS_FOR_NOTE = 3

export function partOf(muscle, exerciseName) {
  const n = (exerciseName || '').toLowerCase()
  switch (muscle) {
    case 'CHEST': return n.includes('incline') || n.includes('low to high') || n.includes('landmine') ? 'UPPER' : 'MAIN'
    case 'BACK':
      if (['pulldown', 'pull-up', 'pull up', 'chin', 'pullover', 'lat '].some((k) => n.includes(k))) return 'LATS'
      if (['deadlift', 'extension', 'good morning'].some((k) => n.includes(k))) return 'LOWER'
      return 'UPPER'
    case 'BICEPS': return n.includes('hammer') || n.includes('reverse') ? 'BRACHIALIS' : 'BICEPS'
    case 'TRICEPS': return ['overhead', 'skull', 'french', 'lying'].some((k) => n.includes(k)) ? 'LONG' : 'OTHER'
    case 'QUADS': return n.includes('leg extension') || n.includes('sissy') ? 'EXTENSION' : 'COMPOUND'
    case 'HAMSTRINGS': return n.includes('curl') ? 'CURL' : 'HINGE'
    case 'CALVES': return n.includes('seated') ? 'SEATED' : 'STANDING'
    default: return null
  }
}

export function partNote(muscle, directSets, byPart) {
  if (directSets < MIN_SETS_FOR_NOTE || !byPart) return null
  const none = (p) => !(byPart[p] > 0)
  switch (muscle) {
    case 'CHEST': return none('UPPER') ? 'Upper chest needs incline work' : null
    case 'BACK': return none('LATS') ? 'Lats need pulldowns or pull-ups' : none('UPPER') ? 'Upper back needs rows' : null
    case 'BICEPS': return none('BRACHIALIS') ? 'Add hammer curls for arm thickness' : null
    case 'TRICEPS': return none('LONG') ? 'Long head needs overhead work' : null
    case 'QUADS': return none('EXTENSION') ? 'Front of the thigh needs leg extensions' : null
    case 'HAMSTRINGS': return none('CURL') ? 'Hamstrings need leg curls too' : none('HINGE') ? 'Hamstrings need a hip hinge too' : null
    case 'CALVES': return none('SEATED') ? 'Lower calf needs seated raises' : null
    default: return null
  }
}

const LABEL = { FRONT: 'front delts', SIDE: 'side delts', REAR: 'rear delts' }
export function shoulderNote(byHead) {
  for (const h of DELT_HEADS) if ((byHead[h] || 0) > DELT_LANDMARKS[h][2]) return `Too much ${LABEL[h].replace('delts', 'delt')} work`
  for (const h of DELT_HEADS) {
    if ((byHead[h] || 0) < DELT_LANDMARKS[h][0]) { const l = LABEL[h]; return `${l[0].toUpperCase()}${l.slice(1)} need more direct work` }
  }
  return null
}

/**
 * Sets still planned this week per muscle, from the plan's remaining days.
 * Returns { MUSCLE: { sets, days: ['Thu', ...] } }. Empty when there is no plan.
 */
export function plannedRest(next, today) {
  if (!next) return {}
  const SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  const { plan } = next
  const days = []
  if (next.mode === 'calendar') {
    const todayIdx = (new Date(`${today}T00:00:00`).getDay() + 6) % 7
    const from = next.status === 'today' ? todayIdx : todayIdx + 1
    for (let i = from; i < Math.min(plan.days.length, 7); i++) days.push({ day: plan.days[next.schedule?.[i] ?? i], label: i === todayIdx ? 'Today' : SHORT[i] })
  } else {
    for (let k = 0; k < next.week.left; k++) days.push({ day: plan.days[next.upcoming?.[k] ?? (next.dayIndex + k) % plan.days.length], label: k === 0 && next.status === 'today' ? 'Today' : 'Coming up' })
  }
  const out = {}
  for (const { day, label } of days) {
    for (const e of day?.exercises || []) {
      if (!e.muscleGroup) continue
      const m = (out[e.muscleGroup] = out[e.muscleGroup] || { sets: 0, days: [] })
      m.sets += e.targetSets || 3
      if (!m.days.includes(label)) m.days.push(label)
    }
  }
  return out
}
