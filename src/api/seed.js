// Built-in exercise library and the sample training history used in demo mode.
import { addDays, daysBetween, parseIso, today, weekStartOf } from './math'
import { CATALOG, RENAMED } from './catalog'
import { sleepBand, sleepScore } from './sleep'

const slug = (name) => 'ex-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
// Renamed exercises keep their old id so saved workouts and plans still resolve.
const OLD_NAME = Object.fromEntries(Object.entries(RENAMED).map(([old, now]) => [now, old]))

export const EXERCISES = CATALOG.map(([name, muscleGroup, secondary, equipment, category]) => ({
  id: slug(OLD_NAME[name] || name),
  name, muscleGroup, secondaryMuscles: secondary ? secondary.split(',') : [], equipment, category, custom: false,
}))

const id = (name) => EXERCISES.find((e) => e.name === name).id

// name, start kg, weekly gain, sets, reps, step kg, ending: how the last session goes.
// 'ego' adds weight for the last two sessions while form falls apart.
const PLAN = {
  Push: [
    ['Barbell Bench Press', 70, 0.012, 4, 6, 2.5, 'up'],
    ['Incline Dumbbell Press', 24, 0.01, 3, 9, 2, 'flat'],
    ['Overhead Press', 42.5, 0.008, 3, 6, 2.5, 'ego'],
    ['Dumbbell Lateral Raise', 9, 0.012, 4, 14, 1, 'dip'],
    ['Triceps Pushdown', 25, 0.012, 3, 12, 2.5, 'up'],
  ],
  Pull: [
    ['Deadlift', 110, 0.012, 3, 5, 2.5, 'up'],
    ['Barbell Row', 60, 0.01, 4, 8, 2.5, 'up'],
    ['Pull Up', 5, 0.03, 3, 8, 2.5, 'up'],
    ['Lat Pulldown', 55, 0.01, 3, 10, 2.5, 'flat'],
    ['Face Pull', 20, 0.01, 3, 15, 2.5, 'up'],
    ['Barbell Curl', 27.5, 0.008, 3, 10, 2.5, 'dip'],
  ],
  Legs: [
    ['Back Squat', 90, 0.012, 4, 5, 2.5, 'up'],
    ['Romanian Deadlift', 80, 0.01, 3, 8, 2.5, 'up'],
    ['Leg Press', 140, 0.012, 3, 10, 5, 'flat'],
    ['Lying Leg Curl', 35, 0.01, 3, 12, 2.5, 'up'],
    ['Standing Calf Raise', 60, 0.01, 4, 12, 5, 'up'],
    ['Cable Crunch', 30, 0.01, 3, 15, 2.5, 'flat'],
  ],
}
const WEEK = [[0, 'Push'], [1, 'Pull'], [3, 'Legs'], [5, 'Push'], [6, 'Pull']]
// A full year, so the year view and streaks are filled: 5 training days a week (over half of all days).
const WEEKS = 53
// The last 14 weeks are the current block; the weeks before it build up to it more slowly.
const BLOCK = WEEKS - 14
const MISSED_WEEK = BLOCK + 8 // one thin week mid-block, so the streak shows a freeze being used

function rng(seed) {
  let s = seed
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296
}

export function buildDemoState() {
  const now = today()
  const start = addDays(weekStartOf(now), -7 * (WEEKS - 1))
  const random = rng(42)
  const sessions = []
  const lastSeen = {}

  const schedule = []
  for (let week = 0; week < WEEKS - 1; week++) {
    for (const [dayOffset, day] of WEEK) {
      const date = addDays(start, week * 7 + dayOffset)
      if (week === MISSED_WEEK && dayOffset > 0) continue
      schedule.push({ week, day, date })
    }
  }
  // This week: a workout on every day so far, so from day two the week is over half done.
  const thisWeek = WEEKS - 1
  const daysSoFar = daysBetween(addDays(start, thisWeek * 7), now) + 1
  const ROTATION = ['Push', 'Pull', 'Legs']
  for (let i = 0; i < daysSoFar; i++) {
    const date = addDays(start, thisWeek * 7 + i)
    schedule.push({ week: thisWeek, day: ROTATION[i % 3], date })
  }

  schedule.forEach(({ week, day, date }, index) => {
    const sessionsLeft = schedule.slice(index + 1).filter((s) => s.day === day).length
    const isLast = sessionsLeft === 0
    const sets = []
    for (const [name, base, gain, setCount, reps, step, ending] of PLAN[day]) {
      // A soft patch in weeks 9-10 gives the history a few red arrows.
      const rel = week - BLOCK
      const slump = rel === 9 || rel === 10 ? 0.97 : 1
      const growth = rel >= 0 ? 1 + gain * rel : 1 + gain * 0.6 * rel
      let weight = Math.max(step, Math.round((base * growth * slump) / step) * step)
      let repAdjust = random() < 0.25 ? -1 : random() < 0.2 ? 1 : 0
      if (isLast && lastSeen[name]) {
        if (ending === 'flat') { weight = lastSeen[name].weight; repAdjust = lastSeen[name].repAdjust }
        if (ending === 'dip') { weight = lastSeen[name].weight; repAdjust = lastSeen[name].repAdjust - 2 }
        if (ending === 'up') { weight = lastSeen[name].weight + step; repAdjust = Math.max(0, lastSeen[name].repAdjust) }
      }
      // Reps lost to bad form on every set of this exercise.
      let formLoss = 0
      if (ending === 'ego' && sessionsLeft <= 1 && lastSeen[name]) {
        weight = lastSeen[name].weight + (sessionsLeft === 1 ? step : 0)
        repAdjust = 0
        formLoss = sessionsLeft === 1 ? 3 : 2
      }
      lastSeen[name] = { weight, repAdjust }
      // Now and then the final set of an exercise gets grindy.
      const grindyLastSet = setCount > 1 && random() < 0.12
      for (let s = 0; s < setCount; s++) {
        const done = Math.max(1, reps + repAdjust - (s === setCount - 1 ? 1 : 0))
        const lost = formLoss || (grindyLastSet && s === setCount - 1 ? 2 : 0)
        sets.push({
          exerciseId: id(name), weightKg: weight, restSeconds: 120, reps: done,
          cleanReps: lost ? Math.max(0, done - lost) : null,
          // The sample plan does pulldowns with the wide bar, then the close MAG for the last set.
          ...(name === 'Lat Pulldown' ? { grip: s === setCount - 1 ? 'MAG_CLOSE' : 'BAR_WIDE' } : {}),
        })
      }
    }
    sessions.push({
      id: 'demo-session-' + (index + 1), name: day, sessionDate: date, templateId: 'demo-template-ppl',
      durationMinutes: 55 + Math.round(random() * 20), notes: null, createdAt: index + 1, sets,
    })
  })

  const cardio = []
  let c = 0
  for (let d = start; d <= now; d = addDays(d, 1)) {
    const weekIndex = Math.floor(daysBetween(start, d) / 7)
    const lazyWeek = weekIndex === BLOCK + 3
    cardio.push({
      id: 'demo-cardio-' + ++c, sessionDate: d, activityType: 'WALK', distanceKm: null, durationMinutes: null,
      steps: Math.round((lazyWeek ? 6500 : 9800) + random() * 3500), avgHeartRate: null,
    })
    const weekday = parseIso(d).getDay()
    if (weekday === 3 || weekday === 0) {
      cardio.push({
        id: 'demo-cardio-' + ++c, sessionDate: d, activityType: 'RUN', distanceKm: 5, steps: null,
        durationMinutes: 29 + Math.round(random() * 4), avgHeartRate: 150 + Math.round(random() * 10),
      })
    }
  }

  // Nights as a watch would report them: mostly 6.5-8 h, a few short ones, scored like the backend.
  const sleep = []
  for (let d = start; d <= now; d = addDays(d, 1)) {
    const short = random() < 0.15
    const asleep = Math.round(short ? 300 + random() * 60 : 390 + random() * 90)
    const awake = Math.round(10 + random() * 40)
    const deep = Math.round(asleep * (0.12 + random() * 0.1))
    const rem = Math.round(asleep * (0.18 + random() * 0.08))
    const wake = new Date(`${d}T06:${String(30 + Math.round(random() * 29)).padStart(2, '0')}:00+05:30`)
    const bed = new Date(wake.getTime() - (asleep + awake) * 60000)
    const score = sleepScore(asleep, awake, deep + rem)
    sleep.push({
      date: d, asleepMinutes: asleep, awakeMinutes: awake, lightMinutes: asleep - deep - rem, deepMinutes: deep, remMinutes: rem,
      bedTime: bed.toISOString(), wakeTime: wake.toISOString(), score, band: sleepBand(score), source: 'HEALTH_CONNECT',
    })
  }

  const bodyWeight = []
  for (let week = 0; week < WEEKS; week++) {
    for (const offset of [0, 3]) {
      const date = addDays(start, week * 7 + offset)
      if (date <= now) bodyWeight.push({ logDate: date, weightKg: Math.round((76 + (week - BLOCK) * 0.12 + (random() - 0.5) * 0.6) * 10) / 10 })
    }
  }

  const day = (name) => ({
    name,
    focus: [name.toUpperCase()],
    exercises: PLAN[name].map(([exercise, , , targetSets, targetReps]) => ({ exerciseId: id(exercise), targetSets, targetReps })),
  })
  return {
    user: { id: 'demo-user', email: 'demo@repcheck.app', displayName: 'Demo lifter', bodyWeightKg: bodyWeight.at(-1).weightKg,
      weeklyStepsGoal: 70000, weeklyWorkoutGoal: 4 },
    customExercises: [],
    templates: [{ id: 'demo-template-ppl', name: 'Push Pull Legs', splitType: 'PPL', createdAt: start, days: [day('Push'), day('Pull'), day('Legs')] }],
    sessions, cardio, bodyWeight, sleep,
  }
}
