// The exercise search: "dip" finds every dip, "chest" everything that trains it, "machine" everything on a machine,
// and "chest machine" both at once. Best matches come first.
import { MUSCLES } from '../api/math'
import { matchesFocus } from '../api/splits'

const MACHINES = ['PIN_LOADED', 'PLATE_LOADED', 'MACHINE', 'SMITH', 'CABLE']
/** What the equipment buttons stand for. */
export const KIT_GROUPS = [
  { id: 'machine', label: 'Machines', kit: MACHINES }, { id: 'cable', label: 'Cables', kit: ['CABLE'] },
  { id: 'dumbbell', label: 'Dumbbells', kit: ['DUMBBELL'] }, { id: 'barbell', label: 'Barbells', kit: ['BARBELL'] },
  { id: 'bodyweight', label: 'Bodyweight', kit: ['BODYWEIGHT'] }, { id: 'kettlebell', label: 'Kettlebells', kit: ['KETTLEBELL'] },
]
const KIT_WORDS = {
  machine: MACHINES, smith: ['SMITH'], cable: ['CABLE'], pin: ['PIN_LOADED'], plate: ['PLATE_LOADED'], loaded: ['PIN_LOADED', 'PLATE_LOADED'],
  dumbbell: ['DUMBBELL'], db: ['DUMBBELL'], barbell: ['BARBELL'], kettlebell: ['KETTLEBELL'], kb: ['KETTLEBELL'], band: ['BAND'],
  bodyweight: ['BODYWEIGHT'], bw: ['BODYWEIGHT'], free: ['BARBELL', 'DUMBBELL', 'KETTLEBELL'], weights: ['BARBELL', 'DUMBBELL', 'KETTLEBELL'],
}
const LEGS = ['QUADS', 'HAMSTRINGS', 'GLUTES', 'CALVES'], ARMS = ['BICEPS', 'TRICEPS']
const MUSCLE_WORDS = {
  chest: ['CHEST'], pec: ['CHEST'], back: ['BACK'], lat: ['BACK'], shoulder: ['SHOULDERS'], delt: ['SHOULDERS'],
  biceps: ['BICEPS'], bi: ['BICEPS'], triceps: ['TRICEPS'], tri: ['TRICEPS'], arm: ARMS, leg: LEGS, lower: LEGS,
  quad: ['QUADS'], quadriceps: ['QUADS'], hamstring: ['HAMSTRINGS'], ham: ['HAMSTRINGS'], glute: ['GLUTES'], butt: ['GLUTES'],
  calf: ['CALVES'], calves: ['CALVES'], ab: ['ABS'], core: ['ABS'], push: ['PUSH'], pull: ['PULL'],
}
// These are in names that mainly train something else: Back Squat, Chest Supported Row, Glute Ham Raise.
const MISLEADING = new Set(['chest', 'back', 'arm', 'leg', 'glute'])
const MEANS = { rdl: 'romanian deadlift', ohp: 'overhead press', trap: 'shrug', traps: 'shrug' }

const LEVEL = { exact: -1, starts: 0, phrase: 1, name: 2, nameStart: 2.2, meaning: 3, inside: 3.5, misleading: 5, also: 6 }

const words = (text) => text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
/** The word and what it could be the plural of: dips, presses, flies. */
const forms = (word) => [word, word.replace(/s$/, ''), word.replace(/es$/, ''), word.replace(/ies$/, 'y')]
/** The table's entry for a word, once it is typed far enough to tell ("sho" is shoulder). */
function meaning(table, word) {
  const exact = forms(word).find((f) => table[f])
  if (exact) return exact
  return word.length < 3 ? undefined : Object.keys(table).find((key) => key.length > 4 && key.startsWith(word))
}
const listOf = (muscles) => (Array.isArray(muscles) ? muscles : (muscles || '').split(',').filter(Boolean))

function inName(word, name) {
  if (forms(word).some((f) => name.words.includes(f))) return LEVEL.name
  if (name.words.some((w) => w.startsWith(word))) return LEVEL.nameStart
  if (word.length < 3) return null
  return name.whole.includes(word) || (word.length > 3 && forms(word).some((f) => f.length > 3 && name.squashed.includes(f))) ? LEVEL.inside : null
}

function levelOf(word, exercise, name) {
  const kit = meaning(KIT_WORDS, word), found = inName(word, name)
  if (kit) {
    if (KIT_WORDS[kit].includes(exercise.equipment)) return LEVEL.meaning + (kit === 'machine' ? ['SMITH', 'CABLE'].indexOf(exercise.equipment) + 1 : 0) / 10
    return found == null ? null : LEVEL.misleading
  }
  const muscle = meaning(MUSCLE_WORDS, word)
  if (!muscle) return found
  const trains = MUSCLE_WORDS[muscle]
  if (trains.includes(exercise.muscleGroup) || trains.includes(exercise.category)) return found == null || found === LEVEL.inside ? LEVEL.meaning : found
  if (found != null && found !== LEVEL.inside) return MISLEADING.has(muscle) ? LEVEL.misleading : found
  return listOf(exercise.secondaryMuscles).some((m) => trains.includes(m)) ? LEVEL.also : null
}

function rank(exercise, typed) {
  const name = { words: words(exercise.name) }
  name.whole = name.words.join(' '); name.squashed = name.words.join('')
  let worst = 0
  for (const word of typed) {
    const level = levelOf(word, exercise, name)
    if (level == null) return null
    worst = Math.max(worst, level)
  }
  // The words side by side in the name beat everything, whatever they mean apart: back squat, single arm.
  const phrase = typed.map((word) => forms(word).find((f) => name.words.includes(f)) || word).join(' '), alone = typed.length === 1
  if (alone && (worst >= LEVEL.misleading || meaning(KIT_WORDS, typed[0]))) return worst
  if (name.whole === phrase) return LEVEL.exact
  if (name.whole.startsWith(phrase)) return LEVEL.starts
  return ` ${name.whole}`.includes(` ${phrase}`) ? LEVEL.phrase : worst
}

/** One letter wrong, missing, extra or swapped with its neighbour. */
function nearly(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  const restA = a.slice(i), restB = b.slice(i)
  return restA.slice(1) === restB.slice(1) || restA === restB.slice(1) || restA.slice(1) === restB ||
    (restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2))
}

/**
 * The exercises that match, best first: [{ exercise, also }]. also: it trains the muscle, but mainly another one.
 * focus: today's muscles, first among equals.
 */
export function findExercises(exercises, search, focus = []) {
  const typed = words(search).flatMap((word) => (MEANS[word] ? words(MEANS[word]) : [word]))
  if (!typed.length) return []
  const look = (query) => exercises.map((exercise) => ({ exercise, rank: rank(exercise, query) })).filter((r) => r.rank != null)
  let found = look(typed)
  if (!found.length) {
    const known = [...new Set([...exercises.flatMap((e) => words(e.name)), ...Object.keys(KIT_WORDS), ...Object.keys(MUSCLE_WORDS)])]
    const fixed = typed.map((word) => (word.length < 4 || known.some((k) => k.startsWith(word)) ? word : known.find((k) => forms(word).some((f) => nearly(f, k))) || word))
    if (fixed.join() !== typed.join()) found = look(fixed)
  }
  const today = (e) => (focus.length && matchesFocus(e, focus) ? 0 : 1)
  return found.sort((a, b) => a.rank - b.rank || today(a.exercise) - today(b.exercise)
    || MUSCLES.indexOf(a.exercise.muscleGroup) - MUSCLES.indexOf(b.exercise.muscleGroup) || a.exercise.name.localeCompare(b.exercise.name))
    .map((r) => ({ exercise: r.exercise, also: r.rank === LEVEL.also }))
}

/** Everything that trains a muscle: the ones mainly for it, then the ones that also do. */
export const forMuscle = (exercises, muscle) => {
  const byName = (list, also) => list.sort((a, b) => a.name.localeCompare(b.name)).map((exercise) => ({ exercise, also }))
  return [...byName(exercises.filter((e) => e.muscleGroup === muscle), false),
    ...byName(exercises.filter((e) => e.muscleGroup !== muscle && listOf(e.secondaryMuscles).includes(muscle)), true)]
}
