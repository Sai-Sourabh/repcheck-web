import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEMO, DEMO_DRAFT_KEY } from './api/mode'
import { DEFAULT_PIN_STEP, convertPinStep, setUnits } from './units'

export const useAuth = create(
  persist(
    (set) => ({
      token: null,
      user: null,
      signIn: ({ token, user }) => set({ token, user }),
      setUser: (user) => set({ user }),
      signOut: () => { set({ token: null, user: null }); usePrefs.getState().setFigure(null) },
    }),
    { name: 'repcheck-auth' },
  ),
)

const emptyDraft = { active: false, startedAt: null, name: '', templateId: null, focus: [], exercises: [] }

/**
 * The workout being logged right now. Persisted, so closing the tab or losing
 * signal in the gym does not lose the session.
 * exercises: [{ exerciseId, hold?, unilateral?, sets: [{ weightKg, reps, cleanReps, holdSeconds, grip?, done }] }]
 * cleanReps is '' when every rep was clean.
 */
export const useDraft = create(
  persist(
    (set) => ({
      ...emptyDraft,
      restEndsAt: null,
      start: ({ name = '', templateId = null, focus = [], exercises = [] }) =>
        set({ active: true, startedAt: Date.now(), name, templateId, focus, exercises, restEndsAt: null }),
      discard: () => set({ ...emptyDraft, restEndsAt: null }),
      setName: (name) => set({ name }),
      addExercise: (exerciseId, sets) =>
        set((s) => s.exercises.some((e) => e.exerciseId === exerciseId) ? s
          : { exercises: [...s.exercises, { exerciseId, sets: sets || [{ weightKg: '', reps: '', cleanReps: '', holdSeconds: '', done: false }] }] }),
      removeExercise: (exerciseId) => set((s) => ({ exercises: s.exercises.filter((e) => e.exerciseId !== exerciseId) })),
      addSet: (exerciseId) =>
        set((s) => ({
          exercises: s.exercises.map((e) => {
            if (e.exerciseId !== exerciseId) return e
            const last = e.sets.at(-1)
            return { ...e, sets: [...e.sets, { weightKg: last?.weightKg ?? '', reps: last?.reps ?? '', cleanReps: '', holdSeconds: last?.holdSeconds ?? '', grip: last?.grip ?? null, done: false }] }
          }),
        })),
      removeSet: (exerciseId, index) =>
        set((s) => ({
          exercises: s.exercises.map((e) => e.exerciseId === exerciseId ? { ...e, sets: e.sets.filter((_, i) => i !== index) } : e),
        })),
      // Per-exercise settings, such as whether hold time is shown.
      updateExercise: (exerciseId, patch) =>
        set((s) => ({ exercises: s.exercises.map((e) => (e.exerciseId === exerciseId ? { ...e, ...patch } : e)) })),
      updateSet: (exerciseId, index, patch) =>
        set((s) => ({
          exercises: s.exercises.map((e) => e.exerciseId === exerciseId
            ? { ...e, sets: e.sets.map((x, i) => (i === index ? { ...x, ...patch } : x)) } : e),
        })),
      startRest: (seconds) => set({ restEndsAt: Date.now() + seconds * 1000 }),
      stopRest: () => set({ restEndsAt: null }),
    }),
    // Apart from the real one: a workout tried out in the demo must not turn up in someone's account.
    { name: DEMO ? DEMO_DRAFT_KEY : 'repcheck-draft' },
  ),
)

export const usePrefs = create(
  persist(
    (set) => ({
      restSeconds: 120,
      theme: 'nocturne',
      colorMode: null, // 'dark' | 'light'; null follows the phone's setting
      flags: true, // motivation flags on Today and during a workout
      legDaysGoal: 2, // leg days a week before Today nudges
      figureChoice: null, // body figure on Progress: 'male' | 'female'; null follows the account's gender
      setLegDaysGoal: (legDaysGoal) => set({ legDaysGoal }),
      setFigure: (figureChoice) => set({ figureChoice }),
      bigThree: {}, // slot key -> exerciseId; a missing slot uses the default (bench, squat, pull-ups)
      setBigThree: (key, exerciseId) => set((s) => ({ bigThree: { ...s.bigThree, [key]: exerciseId || undefined } })),
      gymKit: null, // equipment the gym has, asked once by Build a workout
      setGymKit: (gymKit) => set({ gymKit }),
      builder: null, // Build a workout: null is on until the first plan is saved, true/false is the lifter's choice
      setBuilder: (builder) => set({ builder }),
      unit: 'kg', // 'kg' | 'lbs', only how weights are shown and typed; they are saved in kg
      setUnit: (unit) => set((s) => (unit === s.unit ? s : { unit, pinStep: convertPinStep(s.pinStep, unit) })),
      pinStep: DEFAULT_PIN_STEP, // one pin on a machine or cable stack, in that unit
      setPinStep: (pinStep) => set({ pinStep }),
      setFlags: (flags) => set({ flags }),
      setRestSeconds: (restSeconds) => set({ restSeconds }),
      setTheme: (theme) => set({ theme }),
      setColorMode: (colorMode) => set({ colorMode }),
    }),
    { name: 'repcheck-prefs' },
  ),
)

// The plain formatting functions follow the setting. Pages that show weights read it with useUnit, so they redraw.
setUnits(usePrefs.getState())
usePrefs.subscribe(setUnits)
export const useUnit = () => usePrefs((s) => s.unit)
