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

// One slot is one movement; its exercises are in the order we'd pick them: machines, then the Smith,
// then dumbbells, kettlebells and barbells, and bodyweight when nothing else is there.
const SLOTS = {
  chest: [
    ['Pin-Loaded Vertical Chest Press', 'Plate-Loaded Vertical Chest Press', 'Smith Machine Bench Press', 'Dumbbell Bench Press', 'Kettlebell Floor Press', 'Barbell Bench Press', 'Push Up'],
    ['Pec Deck', 'Cable Fly', 'Dumbbell Fly'],
    ['Pin-Loaded Incline Chest Press', 'Plate-Loaded Incline Chest Press', 'Smith Machine Incline Press', 'Incline Dumbbell Press', 'Incline Barbell Bench Press', 'Decline Push Up'],
  ],
  back: [
    ['Lat Pulldown', 'Plate-Loaded Lat Pulldown', 'Assisted Pull Up', 'Single Arm Dumbbell Row', 'Pull Up'],
    ['Pin-Loaded Seated Row', 'Chest Supported Row', 'Seated Cable Row', 'Smith Machine Row', 'Chest Supported Dumbbell Row', 'Single Arm Kettlebell Row', 'Barbell Row', 'Inverted Row'],
    ['Pin-Loaded Pullover', 'Straight Arm Pulldown'],
    ['Smith Machine Shrug', 'Dumbbell Shrug', 'Barbell Shrug'],
  ],
  legs: [
    ['Seated Leg Press', 'Leg Press', 'Hack Squat', 'Smith Machine Squat', 'Goblet Squat', 'Kettlebell Goblet Squat', 'Back Squat', 'Bodyweight Squat'],
    ['Seated Leg Curl', 'Lying Leg Curl', 'Plate-Loaded Leg Curl', 'Cable Pull Through', 'Smith Machine Romanian Deadlift', 'Dumbbell Romanian Deadlift', 'Kettlebell Deadlift', 'Romanian Deadlift', 'Glute Bridge'],
    ['Plate-Loaded Hip Thrust', 'Glute Kickback Machine', 'Smith Machine Hip Thrust', 'Cable Kickback', 'Kettlebell Swing', 'Hip Thrust', 'Glute Bridge'],
    ['Leg Extension', 'Smith Machine Split Squat', 'Bulgarian Split Squat', 'Barbell Lunge'],
    ['Standing Calf Raise', 'Seated Calf Raise', 'Smith Machine Calf Raise', 'Single Leg Calf Raise'],
  ],
  arms: [
    ['Pin-Loaded Biceps Curl', 'Machine Preacher Curl', 'Plate-Loaded Preacher Curl', 'Cable Curl', 'Dumbbell Curl', 'Kettlebell Curl', 'Barbell Curl'],
    ['Pin-Loaded Triceps Extension', 'Plate-Loaded Seated Dip', 'Triceps Pushdown', 'Smith Machine Close Grip Bench Press', 'Dumbbell Overhead Extension', 'Kettlebell Overhead Extension', 'Skull Crusher', 'Bench Dip'],
    ['Rope Hammer Curl', 'Hammer Curl', 'Reverse Barbell Curl'],
    ['Overhead Cable Extension', 'Dumbbell Skull Crusher', 'Close Grip Bench Press', 'Diamond Push Up'],
  ],
  shoulders: [
    ['Pin-Loaded Shoulder Press', 'Plate-Loaded Shoulder Press', 'Smith Machine Shoulder Press', 'Seated Dumbbell Press', 'Kettlebell Shoulder Press', 'Overhead Press', 'Pike Push Up'],
    ['Pin-Loaded Lateral Raise', 'Plate-Loaded Lateral Raise', 'Cable Lateral Raise', 'Dumbbell Lateral Raise', 'Barbell Upright Row'],
    ['Reverse Pec Deck', 'Face Pull', 'Rear Delt Dumbbell Fly'],
  ],
  abs: [
    ['Ab Crunch Machine', 'Plate-Loaded Ab Crunch', 'Cable Crunch', 'Dead Bug'],
    ['Hanging Leg Raise'],
    ['Plank'],
  ],
}

// With room to spare, the second exercise goes to the regions with two big halves first.
const SECOND = ['legs', 'arms', 'back', 'chest', 'shoulders', 'abs']

/** A plank is held, everything else is counted. */
export const PLANK_SECONDS = 30
const targetOf = (exercise) => exercise.name === 'Plank'
  ? { targetSets: 3, targetReps: 1, holdSeconds: PLANK_SECONDS } : defaultTarget(exercise)

/** "3 × 8", or "3 × 30 s" for a hold. */
export const targetText = (e) => `${e.targetSets} × ${e.holdSeconds ? `${e.holdSeconds} s` : e.targetReps}`

/**
 * Today's exercises. exercises: the app's exercise list; swaps: slot id -> exercise id picked instead.
 * Returns [{ slot, exerciseId, name, equipment, muscleGroup, targetSets, targetReps, holdSeconds?, options }].
 */
export function buildDay({ regions, kit, exercises, swaps = {} }) {
  const picked = REGIONS.map((r) => r.key).filter((key) => regions.includes(key))
  const byName = new Map((exercises || []).filter((e) => !e.custom).map((e) => [e.name, e]))
  const usable = (name) => {
    const e = byName.get(name)
    return e && (e.equipment === 'BODYWEIGHT' || kit.includes(e.equipment)) ? e : null
  }
  const slots = new Map(picked.map((key) => [key, SLOTS[key]
    .map((names, i) => ({ slot: `${key}${i}`, region: key, order: i, options: names.map(usable).filter(Boolean) }))
    .filter((s) => s.options.length)]))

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
  for (const s of chosen) {
    const e = s.options.find((o) => o.id === swaps[s.slot] && !used.has(o.id))
    if (e) { wanted.set(s.slot, e); used.add(e.id) }
  }
  for (const s of chosen) {
    if (wanted.has(s.slot)) continue
    const e = s.options.find((o) => !used.has(o.id))
    if (e) { wanted.set(s.slot, e); used.add(e.id) }
  }
  return chosen.filter((s) => wanted.has(s.slot)).map((s) => {
    const e = wanted.get(s.slot)
    return {
      slot: s.slot, exerciseId: e.id, name: e.name, equipment: e.equipment, muscleGroup: e.muscleGroup, ...targetOf(e),
      options: s.options.filter((o) => o.id === e.id || !used.has(o.id)),
    }
  })
}

const FOCUS = { chest: ['CHEST'], back: ['BACK'], legs: ['LEGS'], arms: ['BICEPS', 'TRICEPS'], shoulders: ['SHOULDERS'], abs: ['CORE'] }
/** What Add exercise opens on while this workout is being logged. */
export const buildFocus = (regions) => REGIONS.filter((r) => regions.includes(r.key)).flatMap((r) => FOCUS[r.key])

/** "Chest, back and arms" */
export function buildName(regions) {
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
