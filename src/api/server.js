// Tracks whether API calls are taking long, so the app can say the server is waking up
// (the free host sleeps after 15 quiet minutes and takes up to a minute to start).
import { create } from 'zustand'

const SLOW_MS = 2500
export const useServer = create(() => ({ slow: false }))

let pending = 0
let timer = null

export function trackRequest() {
  pending += 1
  if (!timer) timer = setTimeout(() => useServer.setState({ slow: true }), SLOW_MS)
  return () => {
    pending -= 1
    if (pending <= 0) {
      pending = 0
      clearTimeout(timer)
      timer = null
      useServer.setState({ slow: false })
    }
  }
}
