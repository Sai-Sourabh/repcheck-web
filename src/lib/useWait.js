import { useEffect, useState } from 'react'
import { RESEND_SECONDS } from './codeFlow'

/** Seconds until another code can be asked for. */
export function useWait(sentAt) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [sentAt])
  return Math.max(0, Math.ceil(RESEND_SECONDS - (now - sentAt) / 1000))
}
