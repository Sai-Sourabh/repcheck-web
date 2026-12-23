import { useEffect, useState, useSyncExternalStore } from 'react'
import { onlineManager } from '@tanstack/react-query'
import { DEMO } from '../api'
import { useServer } from '../api/server'
import { useAuth } from '../store'

const useOnline = () => useSyncExternalStore((changed) => onlineManager.subscribe(changed), () => onlineManager.isOnline())

/** Shown without signal, or while a request has been waiting a few seconds: usually the free server starting up. */
export default function WakeNotice() {
  const slow = useServer((s) => s.slow)
  const online = useOnline()
  const signedIn = useAuth((s) => !!s.token)
  // Said once, then out of the way: a whole workout can go by without signal.
  const [told, setTold] = useState(false)
  useEffect(() => {
    if (online) return undefined
    const timer = setTimeout(() => setTold(true), 6000)
    return () => { clearTimeout(timer); setTold(false) }
  }, [online])
  const [title, text] = !online && (DEMO || told) ? [] : !online
    ? ['No signal.', signedIn ? 'Keep logging, save later.' : 'Connect to log in.']
    : slow ? ['Waking up the server.', 'After a quiet spell the first load takes up to a minute. Your data is safe.'] : []
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+12px)] z-50 flex justify-center px-4">
      {title && (
        <p className="reveal-row max-w-md rounded-lg border border-line bg-panel px-4 py-2.5 text-sm shadow-lg">
          <span className="font-semibold">{title}</span>{' '}
          <span className="text-mute">{text}</span>
        </p>
      )}
    </div>
  )
}
