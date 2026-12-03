import { useServer } from '../api/server'

/** Shown while a request has been waiting a few seconds: usually the free server starting up. */
export default function WakeNotice() {
  const slow = useServer((s) => s.slow)
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-4">
      {slow && (
        <p className="reveal-row max-w-md rounded-lg border border-line bg-panel px-4 py-2.5 text-sm shadow-lg">
          <span className="font-semibold">Waking up the server.</span>{' '}
          <span className="text-mute">After a quiet spell the first load takes up to a minute. Your data is safe.</span>
        </p>
      )}
    </div>
  )
}
