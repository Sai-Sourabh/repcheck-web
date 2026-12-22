import { defaultTarget } from './splits'

// Build a workout: pick muscles, say what the gym has, get today's exercises.

export const REGIONS = [
  { key: 'chest', label: 'Chest', side: 'front' },
  { key: 'back', label: 'Back', side: 'back' },
  { key: 'legs', label: 'Legs and glutes', side: null },
  { key: 'arms', label: 'Arms', side: null },
  { key: 'shoulders', label: 'Shoulders', side: null },
  { key: 'abs', label: 'Abs', side: 'front' },
]

export const KIT = [
  { title: 'Machines', items: [['PIN_LOADED', 'Pin-loaded'], ['PLATE_LOADED', 'Plate-loaded'], ['CABLE', 'Cables'], ['SMITH', 'Smith machine']] },
  { title: 'Free weights', items: [['DUMBBELL', 'Dumbbells'], ['KETTLEBELL', 'Kettlebells'], ['BARBELL', 'Barbells']] },
]
export const ALL_KIT = KIT.flatMap((group) => group.items.map(([id]) => id))

export const MAX_EXERCISES = 6
const MAX_FOR_ONE = 5

// One slot is one movement. Each choice is an everyday name and the library exercises it can mean: when the version
// doesn't matter (vertical or horizontal, pin or plate) we log the one the lifter already does, else the first.
// Heavy lifts go machine first, then the Smith, dumbbells and barbells. Small lifts start with the common version.
export const SLOTS = {
  chest: [
    [['Chest Press Machine', 'Pin-Loaded Vertical Chest Press', 'Plate-Loaded Vertical Chest Press', 'Pin-Loaded Horizontal Chest Press', 'Plate-Loaded Horizontal Chest Press'],
      ['Smith Bench Press', 'Smith Machine Bench Press'], ['Dumbbell Bench Press'], ['Kettlebell Floor Press'], ['Barbell Bench Press'], ['Push Up']],
    [['Pec Deck'], ['Cable Fly'], ['Dumbbell Fly']],
    [['Incline Press Machine', 'Pin-Loaded Incline Chest Press', 'Plate-Loaded Incline Chest Press'], ['Incline Smith Press', 'Smith Machine Incline Press'],
      ['Incline Dumbbell Press'], ['Incline Barbell Press', 'Incline Barbell Bench Press'], ['Decline Push Up']],
  ],
  back: [
    [['Lat Pulldown', 'Lat Pulldown', 'Plate-Loaded Lat Pulldown'], ['Assisted Pull Up'], ['One Arm Dumbbell Row', 'Single Arm Dumbbell Row'], ['Pull Up']],
    [['Row Machine', 'Pin-Loaded Seated Row', 'Plate-Loaded Low Row'], ['Cable Row', 'Seated Cable Row'], ['Chest Supported Row', 'Chest Supported Row', 'Chest Supported Dumbbell Row'],
      ['Smith Row', 'Smith Machine Row'], ['Kettlebell Row', 'Single Arm Kettlebell Row'], ['Barbell Row'], ['Inverted Row']],
    [['Straight Arm Pulldown']],
    [['Dumbbell Shrug'], ['Smith Shrug', 'Smith Machine Shrug'], ['Barbell Shrug']],
  ],
  legs: [
    [['Leg Press', 'Leg Press', 'Seated Leg Press'], ['Hack Squat'], ['Smith Squat', 'Smith Machine Squat'], ['Goblet Squat', 'Goblet Squat', 'Kettlebell Goblet Squat'],
      ['Barbell Squat', 'Back Squat'], ['Bodyweight Squat']],
    [['Leg Curl', 'Seated Leg Curl', 'Lying Leg Curl', 'Plate-Loaded Leg Curl'], ['Smith Romanian Deadlift', 'Smith Machine Romanian Deadlift'], ['Dumbbell Romanian Deadlift'],
      ['Kettlebell Deadlift'], ['Barbell Romanian Deadlift', 'Romanian Deadlift'], ['Glute Bridge']],
    [['Hip Thrust Machine', 'Plate-Loaded Hip Thrust'], ['Smith Hip Thrust', 'Smith Machine Hip Thrust'], ['Glute Kickback Machine'], ['Cable Kickback'], ['Kettlebell Swing'],
      ['Barbell Hip Thrust', 'Hip Thrust'], ['Glute Bridge']],
    [['Leg Extension'], ['Smith Split Squat', 'Smith Machine Split Squat'], ['Dumbbell Lunge', 'Walking Lunge', 'Reverse Lunge'], ['Barbell Lunge']],
    [['Calf Raise Machine', 'Standing Calf Raise', 'Seated Calf Raise', 'Leg Press Calf Raise'], ['Smith Calf Raise', 'Smith Machine Calf Raise'], ['Dumbbell Calf Raise', 'Single Leg Calf Raise']],
  ],
  arms: [
    [['Cable Curl'], ['Barbell Curl', 'Barbell Curl', 'EZ Bar Curl'], ['Dumbbell Curl'], ['Preacher Curl', 'Machine Preacher Curl', 'Plate-Loaded Preacher Curl', 'EZ Bar Preacher Curl', 'Dumbbell Preacher Curl'], ['Kettlebell Curl']],
    [['Triceps Pushdown', 'Triceps Pushdown', 'Rope Pushdown'], ['Dip Machine', 'Pin-Loaded Seated Dip', 'Plate-Loaded Seated Dip'], ['Skull Crusher', 'Skull Crusher', 'EZ Bar Skull Crusher', 'Dumbbell Skull Crusher'],
      ['Kettlebell Overhead Extension'], ['Bench Dip']],
    [['Hammer Curl', 'Hammer Curl', 'Rope Hammer Curl'], ['Preacher Curl', 'EZ Bar Preacher Curl', 'Dumbbell Preacher Curl', 'Machine Preacher Curl', 'Plate-Loaded Preacher Curl']],
    [['Overhead Triceps Extension', 'Overhead Cable Extension', 'Dumbbell Overhead Extension'], ['Close Grip Bench Press'], ['Diamond Push Up']],
  ],
  shoulders: [
    [['Shoulder Press Machine', 'Pin-Loaded Shoulder Press', 'Plate-Loaded Shoulder Press'], ['Smith Shoulder Press', 'Smith Machine Shoulder Press'],
      ['Dumbbell Shoulder Press', 'Seated Dumbbell Press', 'Standing Dumbbell Press'], ['Kettlebell Shoulder Press'], ['Barbell Shoulder Press', 'Overhead Press', 'Seated Barbell Press'], ['Pike Push Up']],
    [['Dumbbell Lateral Raise', 'Dumbbell Lateral Raise', 'Seated Dumbbell Lateral Raise'], ['Cable Lateral Raise'], ['Lateral Raise Machine', 'Pin-Loaded Lateral Raise', 'Plate-Loaded Lateral Raise'], ['Upright Row', 'Barbell Upright Row']],
    [['Reverse Pec Deck'], ['Face Pull'], ['Rear Delt Fly', 'Rear Delt Dumbbell Fly']],
  ],
  abs: [
    [['Ab Crunch Machine', 'Ab Crunch Machine', 'Plate-Loaded Ab Crunch'], ['Cable Crunch'], ['Sit Up', 'Decline Sit Up']],
    [['Hanging Leg Raise']],
    [['Plank']],
  ],
}
// Only worth offering when there are no dumbbells for the same movement.
const NO_DUMBBELLS = new Set(['Kettlebell Floor Press', 'Kettlebell Row', 'Kettlebell Shoulder Press', 'Kettlebell Curl', 'Kettlebell Overhead Extension', 'Kettlebell Deadlift'])

// Arms follow what they are trained with: triceps lead after chest, biceps lead after back, two to one.
// pick: which arm slots are allowed, in the order they are given out; show: the lead muscle comes first in the workout.
const ARMS = { triceps: { pick: [0, 1, 3], show: [1, 3, 0] }, biceps: { pick: [0, 1, 2], show: [0, 2, 1] }, even: { pick: [0, 1, 2, 3], show: [0, 1, 2, 3] } }
const armsPlan = (picked) => {
  const chest = picked.includes('chest'), back = picked.includes('back')
  return chest === back ? ARMS.even : chest ? ARMS.triceps : ARMS.biceps
}

// With room to spare, the second exercise goes to the regions with two big halves first.
const SECOND = ['legs', 'arms', 'back', 'chest', 'shoulders', 'abs']

/** A plank is held, everything else is counted. */
export const PLANK_SECONDS = 30
const SMALL = /curl|raise|fly|deck|face pull|upright|shrug|kickback|extension|pushdown|skull|crunch|sit up/i
const targetOf = (exercise) => exercise.name === 'Plank' ? { targetSets: 3, targetReps: 1, holdSeconds: PLANK_SECONDS }
  : SMALL.test(exercise.name) ? { targetSets: 3, targetReps: 12 } : defaultTarget(exercise)

/** "3 × 8", or "3 × 30 s" for a hold. */
export const targetText = (e) => `${e.targetSets} × ${e.holdSeconds ? `${e.holdSeconds} s` : e.targetReps}`

/**
 * Today's exercises, under their everyday names.
 * exercises: the app's exercise list; swaps: slot id -> name picked instead; lifts: what the lifter has logged.
 * Returns [{ slot, name, exerciseId, muscleGroup, targetSets, targetReps, holdSeconds?, options: [name] }].
 */
export function buildDay({ regions, kit, exercises, swaps = {}, lifts = [] }) {
  const picked = REGIONS.map((r) => r.key).filter((key) => regions.includes(key))
  const byName = new Map((exercises || []).filter((e) => !e.custom).map((e) => [e.name, e]))
  const logged = (lifts || []).map((l) => l.exerciseId) // latest first
  const usable = (name) => {
    const e = byName.get(name)
    return e && (e.equipment === 'BODYWEIGHT' || kit.includes(e.equipment)) ? e : null
  }
  const choice = ([label, ...means]) => {
    if (NO_DUMBBELLS.has(label) && kit.includes('DUMBBELL')) return null
    const found = (means.length ? means : [label]).map(usable).filter(Boolean)
    const exercise = logged.map((id) => found.find((e) => e.id === id)).find(Boolean) || found[0]
    return exercise ? { label, exercise } : null
  }
  const arms = armsPlan(picked)
  const slotsOf = (key) => {
    const taken = new Set() // a slot that could only repeat an earlier one is left out, so its place goes to something else
    return (key === 'arms' ? arms.pick : SLOTS[key].map((_, i) => i))
      .map((i) => ({ slot: `${key}${i}`, region: key, order: key === 'arms' ? arms.show.indexOf(i) : i, options: SLOTS[key][i].map(choice).filter(Boolean) }))
      .filter((s) => {
        const first = s.options.find((o) => !taken.has(o.exercise.id))
        if (first) taken.add(first.exercise.id)
        return first
      })
  }
  const slots = new Map(picked.map((key) => [key, slotsOf(key)]))

  // One exercise per region, then a second each, and so on until the workout is full.
  const limit = picked.length === 1 ? MAX_FOR_ONE : MAX_EXERCISES
  const chosen = []
  for (let round = 0; chosen.length < limit && round < MAX_FOR_ONE; round++) {
    for (const key of round === 0 ? picked : SECOND.filter((k) => picked.includes(k))) {
      const slot = slots.get(key)[round]
      if (slot && chosen.length < limit) chosen.push(slot)
    }
  }
  chosen.sort((a, b) => picked.indexOf(a.region) - picked.indexOf(b.region) || a.order - b.order)

  // Swaps first, so a slot left alone never repeats something picked by hand elsewhere.
  const used = new Set()
  const wanted = new Map()
  const take = (s, fits) => {
    const o = !wanted.has(s.slot) && s.options.find((x) => !used.has(x.exercise.id) && fits(x))
    if (o) { wanted.set(s.slot, o); used.add(o.exercise.id) }
  }
  for (const s of chosen) take(s, (o) => o.label === swaps[s.slot])
  for (const s of chosen) take(s, () => true)
  return chosen.filter((s) => wanted.has(s.slot)).map((s) => {
    const { label, exercise } = wanted.get(s.slot)
    return {
      slot: s.slot, name: label, exerciseId: exercise.id, muscleGroup: exercise.muscleGroup, ...targetOf(exercise),
      options: s.options.filter((o) => o.label === label || !used.has(o.exercise.id)).map((o) => o.label),
    }
  })
}

const FOCUS = { chest: ['CHEST'], back: ['BACK'], legs: ['LEGS'], arms: ['BICEPS', 'TRICEPS'], shoulders: ['SHOULDERS'], abs: ['CORE'] }
/** What Add exercise opens on while this workout is being logged. */
export const buildFocus = (regions) => REGIONS.filter((r) => regions.includes(r.key)).flatMap((r) => FOCUS[r.key])

/** "Chest, back and arms"; four or more is "Upper body", or "Full body" with legs. */
export function buildName(regions) {
  if (regions.length > 3) return regions.includes('legs') ? 'Full body' : 'Upper body'
  const names = REGIONS.filter((r) => regions.includes(r.key)).map((r, i) => {
    const label = r.key === 'legs' ? 'Legs' : r.label
    return i ? label.toLowerCase() : label
  })
  return names.length > 2 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names.join(' and ')
}

/** About 7 minutes an exercise (3 sets with rest), to the nearest 5. */
export const buildMinutes = (count) => Math.round((count * 7) / 5) * 5

/**
 * Whether Build a workout shows. It is on until the first plan is saved: from then on Up next says what to train.
 * choice: null follows that rule; true or false is what the lifter set in Settings, and it always wins.
 */
export const builderOn = (choice, plans) => choice ?? !(plans?.length > 0)

/** What to store for a tap on the switch. Matching the rule stores nothing, so the rule keeps working. */
export const builderChoice = (on, plans) => (on === builderOn(null, plans) ? null : on)
