// What was being confirmed when the lifter left for their inbox. An iPhone often closes the app meanwhile, so it is
// kept on the phone until the code runs out. The password never is: it is asked for again.
const KEY = 'repcheck-code'
export const CODE_MINUTES = 15
export const RESEND_SECONDS = 60

export function saveFlow({ kind, email, displayName, gender }, now = Date.now()) {
  const flow = { kind, email, displayName, gender, sentAt: now }
  try { localStorage.setItem(KEY, JSON.stringify(flow)) } catch { /* private mode */ }
  return flow
}

export function readFlow(now = Date.now()) {
  try {
    const flow = JSON.parse(localStorage.getItem(KEY))
    return flow && now - flow.sentAt < CODE_MINUTES * 60_000 ? flow : null
  } catch { return null }
}

export function clearFlow() {
  try { localStorage.removeItem(KEY) } catch { /* private mode */ }
}
