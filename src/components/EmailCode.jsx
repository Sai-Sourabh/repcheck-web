import { useEffect, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { api } from '../api'
import { RESEND_SECONDS, saveFlow } from '../lib/codeFlow'

/** Seconds until another code can be asked for. */
function useWait(sentAt) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [sentAt])
  return Math.max(0, Math.ceil(RESEND_SECONDS - (now - sentAt) / 1000))
}

/** Asks for the email of the account whose password is forgotten. */
export function ForgotPassword({ email: typed, onSent, onBack }) {
  const [email, setEmail] = useState(typed)
  const send = useMutation({ mutationFn: () => api.forgotPassword(email), onSuccess: () => onSent(saveFlow({ kind: 'reset', email })) })
  return (
    <form className="auth-form auth-step" onSubmit={(e) => { e.preventDefault(); send.mutate() }}>
      <h2>Reset your password</h2>
      <p>We&apos;ll email you a code.</p>
      <label>Email<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" /></label>
      {send.isError && <p className="auth-error" role="alert">{send.error.message}</p>}
      <button className="auth-go" type="submit" disabled={send.isPending}>{send.isPending ? 'Sending…' : 'Send code'}</button>
      <div className="auth-links"><button type="button" onClick={onBack}>Back to log in</button></div>
    </form>
  )
}

/**
 * The code from the email. flow: { kind: 'signup' | 'reset', email, displayName, gender, sentAt }.
 * password: what was typed at sign-up, or '' when it has to be asked (a reset, or the app was closed meanwhile).
 */
export function EnterCode({ flow, password: typed, onFlow, onDone, onBack }) {
  const signup = flow.kind === 'signup'
  const [askPassword] = useState(!typed)
  const [password, setPassword] = useState(typed)
  const [code, setCode] = useState('')
  const wait = useWait(flow.sentAt)
  const { email, displayName, gender } = flow

  const finish = useMutation({
    mutationFn: (digits) => (signup
      ? api.confirmSignup({ email, password, displayName, gender: gender || null, code: digits })
      : api.resetPassword({ email, password, code: digits })),
    onSuccess: onDone,
  })
  const resend = useMutation({
    mutationFn: () => (signup ? api.signup({ email, password: password || 'not-used-yet', displayName, gender: gender || null }) : api.forgotPassword(email)),
    onSuccess: (answer) => {
      if (answer?.session) { onDone(answer.session); return } // emails are down: the account exists without a code
      setCode(''); finish.reset(); onFlow(saveFlow(flow))
    },
  })
  const type = (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 6)
    setCode(digits)
    if (finish.isError) finish.reset()
    if (digits.length === 6 && !askPassword && digits !== code) finish.mutate(digits)
  }
  const error = finish.error || resend.error
  return (
    <form className="auth-form auth-step" onSubmit={(e) => { e.preventDefault(); finish.mutate(code) }}>
      <h2>Check your email</h2>
      <p>{signup ? 'We sent a code to' : 'If there is an account, we sent a code to'} <b>{email}</b></p>
      <label className="auth-code">6-digit code
        <input required autoFocus value={code} onChange={type} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" placeholder="000000" />
      </label>
      {/* For password managers: which account the password belongs to. */}
      <input type="email" value={email} readOnly hidden autoComplete="username" />
      {askPassword && (
        <label>{signup ? 'Password' : 'New password'} (8 characters or more)
          <input required type="password" minLength={8} maxLength={72} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="Password" />
        </label>
      )}
      {error && <p className="auth-error" role="alert">{error.message}</p>}
      <button className="auth-go" type="submit" disabled={finish.isPending || code.length < 6}>
        {finish.isPending ? (signup ? 'Creating account…' : 'Saving…') : (signup ? 'Create account' : 'Save and log in')}
      </button>
      <div className="auth-links">
        <button type="button" onClick={() => resend.mutate()} disabled={wait > 0 || resend.isPending}>{wait > 0 ? `Resend in ${wait}s` : 'Resend code'}</button>
        <button type="button" onClick={onBack}>{signup ? 'Change email' : 'Back to log in'}</button>
      </div>
      <p className="auth-fine">Not there? Look in spam.</p>
    </form>
  )
}
