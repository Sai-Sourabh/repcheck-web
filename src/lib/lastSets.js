import { onlineManager, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { CATALOG } from '../api/catalog'

/** Whether the list kept on the phone has every built-in exercise this version of the app knows. */
export function hasWholeCatalog(list) {
  const names = new Set((list || []).map((e) => e.name))
  return CATALOG.every(([name]) => names.has(name))
}
// The list only changes with a release, or when you add your own (which refreshes it).
export const EXERCISES_STALE = (query) => (hasWholeCatalog(query.state.data) ? 24 * 60 * 60_000 : 0)

// On a signal this weak, start from the sets saved on the phone.
const WAIT_MS = 4000

/** Last time's sets from everything loaded so far, the newest answer for each exercise. */
export function savedLastSets(queryClient, ids) {
  const newest = new Map()
  const answers = queryClient.getQueryCache().findAll({ queryKey: ['previous'] })
    .filter((q) => Array.isArray(q.state.data)).sort((a, b) => a.state.dataUpdatedAt - b.state.dataUpdatedAt)
  for (const q of answers) for (const p of q.state.data) newest.set(p.exerciseId, p)
  return ids.filter((id) => newest.has(id)).map((id) => newest.get(id))
}

/** Last time's sets for these exercises: from the server, or the saved ones when there is no answer. Never fails. */
export async function lastSets(queryClient, ids) {
  const saved = () => savedLastSets(queryClient, ids)
  if (!ids.length) return []
  if (!onlineManager.isOnline()) return saved()
  const asked = queryClient.fetchQuery({ queryKey: ['previous', ids.join(',')], queryFn: () => api.previous(ids) }).catch(saved)
  // Nothing saved yet (a new phone): give the server the time it needs.
  if (!saved().length) return asked
  return Promise.race([asked, new Promise((resolve) => setTimeout(() => resolve(saved()), WAIT_MS))])
}

export function useLastSets(ids) {
  const queryClient = useQueryClient()
  return useQuery({ queryKey: ['previous', ids.join(',')], queryFn: () => api.previous(ids), enabled: ids.length > 0,
    placeholderData: () => { const saved = savedLastSets(queryClient, ids); return saved.length ? saved : undefined } })
}

/** Loads what logging needs while there is signal: the exercises, and last time's sets for every day of the plan. */
export function useReadyForGym(plan) {
  const ids = [...new Set((plan?.days || []).flatMap((d) => d.exercises.map((e) => e.exerciseId)))].sort()
  useQuery({ queryKey: ['previous', ids.join(',')], queryFn: () => api.previous(ids), enabled: ids.length > 0 })
  useQuery({ queryKey: ['exercises'], queryFn: api.listExercises, staleTime: EXERCISES_STALE })
}
