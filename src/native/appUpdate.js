import { useQuery } from '@tanstack/react-query'
import { APK_URL, NATIVE } from './health'

const RELEASES = 'https://api.github.com/repos/Sai-Sourabh/repcheck-web/releases/latest'
const DISMISSED = 'repcheck.update-dismissed'

/** "android-63" -> 63; anything else -> 0. */
export const buildOfTag = (tag) => Number(/^android-(\d+)$/.exec(tag || '')?.[1] || 0)

/** The newer build to offer, or null. Both numbers are the Android workflow's run number. */
export function newerBuild(installed, latest, dismissed = 0) {
  if (!installed || !latest || latest <= installed || latest <= dismissed) return null
  return latest
}

const readDismissed = () => { try { return Number(localStorage.getItem(DISMISSED)) || 0 } catch { return 0 } }

/** In the Android app: is a newer APK out? Checks GitHub at most every 6 hours. */
export function useAppUpdate() {
  const q = useQuery({
    queryKey: ['app-update'],
    enabled: NATIVE,
    staleTime: 6 * 60 * 60 * 1000,
    retry: false,
    queryFn: async () => {
      const { App } = await import('@capacitor/app')
      const [info, res] = await Promise.all([App.getInfo(), fetch(RELEASES, { headers: { Accept: 'application/vnd.github+json' } })])
      if (!res.ok) return null
      const latest = buildOfTag((await res.json()).tag_name)
      return newerBuild(Number(info.build), latest, readDismissed())
    },
  })
  return {
    build: q.data || null,
    install: () => { window.location.href = APK_URL },
    dismiss: (build) => { try { localStorage.setItem(DISMISSED, String(build)) } catch { /* private mode */ } q.refetch() },
  }
}
