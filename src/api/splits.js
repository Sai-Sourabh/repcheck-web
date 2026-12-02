// Split presets and the "focus" that tells the exercise picker what a day trains.
// A focus is a list of muscle groups (CHEST, QUADS, ...) and/or movement
// categories (PUSH, PULL, LEGS, CORE), matching the backend's TemplateDay.focus.
import { MUSCLES } from './math'

export const CATEGORIES = ['PUSH', 'PULL', 'LEGS', 'CORE']

export const SPLIT_PRESETS = [
  {
    id: 'PPL',
    label: 'Push Pull Legs',
    days: [
      { name: 'Push', focus: ['PUSH'] },
      { name: 'Pull', focus: ['PULL'] },
      { name: 'Legs', focus: ['LEGS'] },
    ],
  },
  {
    id: 'Chest-Tri / Back-Bi / Shoulders-Legs',
    label: 'Chest-Tri / Back-Bi / Shoulders-Legs',
    days: [
      { name: 'Chest & Triceps', focus: ['CHEST', 'TRICEPS'] },
      { name: 'Back & Biceps', focus: ['BACK', 'BICEPS'] },
      { name: 'Shoulders & Quads', focus: ['SHOULDERS', 'QUADS'] },
      { name: 'Shoulders & Hamstrings', focus: ['SHOULDERS', 'HAMSTRINGS'] },
    ],
  },
  { id: 'Custom', label: 'Custom', days: [{ name: 'Day 1', focus: [] }] },
]

export const presetFor = (splitType) => SPLIT_PRESETS.find((p) => p.id === splitType) || SPLIT_PRESETS[2]

export const presetDays = (splitType) =>
  presetFor(splitType).days.map((d) => ({ name: d.name, focus: [...d.focus], exercises: [] }))

// Words in a day's name that imply a focus, for plans saved before days had one.
const WORDS = [
  [/\bpush/i, ['PUSH']],
  [/\bpull/i, ['PULL']],
  [/\blegs?\b|\blower\b/i, ['LEGS']],
  [/\bupper\b/i, ['CHEST', 'BACK', 'SHOULDERS', 'BICEPS', 'TRICEPS']],
  [/\barms?\b/i, ['BICEPS', 'TRICEPS']],
  [/\bchest/i, ['CHEST']],
  [/\bback\b/i, ['BACK']],
  [/\bshoulders?|\bdelts?\b/i, ['SHOULDERS']],
  [/\btri(ceps|s)?\b/i, ['TRICEPS']],
  [/\bbi(ceps|s)?\b/i, ['BICEPS']],
  [/\bquads?\b/i, ['QUADS']],
  [/\bhams?(trings?)?\b/i, ['HAMSTRINGS']],
  [/\bglutes?\b/i, ['GLUTES']],
  [/\bcal(f|ves)\b/i, ['CALVES']],
  [/\babs\b|\bcore\b/i, ['ABS']],
]

export function inferFocus(dayName = '') {
  const focus = []
  for (const [pattern, values] of WORDS) {
    if (pattern.test(dayName)) values.forEach((v) => !focus.includes(v) && focus.push(v))
  }
  return focus
}

/** The day's saved focus, or one guessed from its name. */
export const focusOf = (day) => (day?.focus?.length ? day.focus : inferFocus(day?.name))

export const matchesFocus = (exercise, focus) =>
  !focus?.length || focus.includes(exercise.category) || focus.includes(exercise.muscleGroup)

const LABELS = { PUSH: 'Push', PULL: 'Pull', LEGS: 'Legs', CORE: 'Core' }
const pretty = (v) => LABELS[v] || v.charAt(0) + v.slice(1).toLowerCase()

/** ['CHEST', 'TRICEPS'] -> "Chest & Triceps", ['PUSH'] -> "Push" */
export function focusLabel(focus) {
  if (!focus?.length) return 'All muscles'
  const names = focus.map(pretty)
  return names.length <= 2 ? names.join(' & ') : `${names.slice(0, -1).join(', ')} & ${names.at(-1)}`
}

/** Orders exercises by muscle (in the app's standard order), then name. */
export function byMuscle(a, b) {
  return MUSCLES.indexOf(a.muscleGroup) - MUSCLES.indexOf(b.muscleGroup) || a.name.localeCompare(b.name)
}

/** Starting sets x reps when an exercise is added to a plan: heavy compounds lower, the rest higher. */
export function defaultTarget(exercise) {
  const compound = exercise.equipment === 'BARBELL' || (exercise.secondaryMuscles?.length ?? 0) > 0
  return compound ? { targetSets: 3, targetReps: 8 } : { targetSets: 3, targetReps: 12 }
}

/** Upper-cases and de-duplicates a focus list, dropping anything unknown. */
export function normalizeFocus(focus) {
  const known = new Set([...MUSCLES, ...CATEGORIES])
  const out = []
  for (const raw of focus || []) {
    const v = String(raw).trim().toUpperCase()
    if (known.has(v) && !out.includes(v)) out.push(v)
  }
  return out
}
