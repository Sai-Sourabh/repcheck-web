import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { lastSets } from '../lib/lastSets'
import { focusOf } from './splits'
import { nextTarget } from './progression'
import { useDraft } from '../store'
import { setLine, useFlag } from '../components/Flag'

/** Starts a workout from a plan day, pre-filling each set with last time's weight and the plan's rep target. */
export function useStartFromDay() {
  const start = useDraft((s) => s.start)
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(null)
  const startFromDay = async (template, day, key = day.name) => {
    setBusy(key)
    try {
      const previous = await lastSets(queryClient, day.exercises.map((e) => e.exerciseId))
      const last = new Map(previous.map((p) => [p.exerciseId, p.sets]))
      start({
        name: day.name,
        templateId: template.id,
        focus: focusOf(day),
        exercises: day.exercises.map((e) => {
          const before = last.get(e.exerciseId)
          // Today's target (one more rep, or more weight) shows as placeholders in the set inputs.
          const target = nextTarget(before, { targetReps: e.targetReps })
          return {
            exerciseId: e.exerciseId,
            label: e.name, // everyday name from Build a workout; plan days leave it out
            targetReps: e.targetReps,
            sets: Array.from({ length: e.targetSets }, (_, i) => {
              // With a target, sets start empty: the inputs show today's target as grey placeholders.
              if (target) return { weightKg: '', reps: '', cleanReps: '', holdSeconds: '', done: false }
              const match = before?.[Math.min(i, before.length - 1)]
              return {
                weightKg: match?.weightKg > 0 ? String(match.weightKg) : '',
                reps: String(e.targetReps), cleanReps: '',
                holdSeconds: match?.holdSeconds ? String(match.holdSeconds) : e.holdSeconds ? String(e.holdSeconds) : '', done: false,
              }
            }),
          }
        }),
      })
      useFlag.getState().show(setLine('first'))
    } finally {
      setBusy(null)
    }
  }
  return { startFromDay, busy }
}
