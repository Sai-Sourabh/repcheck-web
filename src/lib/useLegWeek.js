import { useQueries, useQuery } from '@tanstack/react-query'
import { api } from '../api'
import { today } from '../api/math'
import { legDaysIn, setsIn, thisAndLastWeek } from '../api/legBalance'
import { usePrefs } from '../store'

/** Leg days this week and last week, plus the weekly goal and the sets each half of the body got. */
export function useLegWeek() {
  const goal = usePrefs((s) => s.legDaysGoal ?? 2)
  const date = today()
  const { thisWeek, lastWeek } = thisAndLastWeek(date)
  const recent = useQuery({ queryKey: ['workouts-recent'], queryFn: () => api.listWorkouts(0, 40) })
  const ids = (recent.data?.items || []).filter((w) => w.sessionDate >= lastWeek).map((w) => w.id)
  const details = useQueries({ queries: ids.map((id) => ({ queryKey: ['workout', id], queryFn: () => api.getWorkout(id), staleTime: 5 * 60 * 1000 })) })
  const ready = recent.isSuccess && details.every((d) => d.isSuccess)
  const workouts = details.map((d) => d.data).filter(Boolean)
  return {
    ready, goal, date,
    thisWeek: legDaysIn(workouts, thisWeek),
    lastWeek: legDaysIn(workouts, lastWeek),
    sets: { thisWeek: setsIn(workouts, thisWeek), lastWeek: setsIn(workouts, lastWeek) },
    sessions: recent.data?.items || [],
  }
}
