import { useQuery } from '@tanstack/react-query'
import { api } from '../api'
import { NATIVE, lastSyncedAt } from '../native/health'

/** A watch counts as connected once it has sent something: a night of sleep, an iPhone sync, or steps from this phone. */
export const watchConnected = (status, phoneSynced = false) => !!(status?.lastNight || status?.keyLastUsedAt || phoneSynced)

export function useWatch() {
  const status = useQuery({ queryKey: ['sync-status'], queryFn: api.syncStatus })
  return watchConnected(status.data, NATIVE && !!lastSyncedAt())
}
