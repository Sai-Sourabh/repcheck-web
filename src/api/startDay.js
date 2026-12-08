import { useState } from 'react'
import { api } from './index'
import { focusOf } from './splits'
import { useDraft } from '../store'
import { setLine, useFlag } from '../components/Flag'

/** Starts a workout from a plan day, pre-filling each set with last time's weight and the plan's rep target. */
export function useStartFromDay() {
  const start = useDraft((s) => s.start)
  const [busy, setBusy] = useState(null)
  const startFromDay = async (template, day, key = day.name) => {
    setBusy(key)
    try {
      const previous = await api.previous(day.exercises.map((e) => e.exerciseId))
      const last = new Map(previous.map((p) => [p.exerciseId, p.sets]))
      start({
        name: day.name,
        templateId: template.id,
        focus: focusOf(day),
        exercises: day.exercises.map((e) => ({
          exerciseId: e.exerciseId,
          sets: Array.from({ length: e.targetSets }, (_, i) => {
            const before = last.get(e.exerciseId)
            const match = before?.[Math.min(i, before.length - 1)]
            return {
              weightKg: match ? (match.weightKg > 0 ? String(match.weightKg) : '') : '', reps: String(e.targetReps), cleanReps: '',
              holdSeconds: match?.holdSeconds ? String(match.holdSeconds) : '', done: false,
            }
          }),
        })),
      })
      useFlag.getState().show(setLine('first'))
    } finally {
      setBusy(null)
    }
  }
  return { startFromDay, busy }
}
