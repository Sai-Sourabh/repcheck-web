import { useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { DEMO, api } from '../api'
import { useWait } from '../lib/useWait'
import { useAuth } from '../store'
import SpringSheet from './SpringSheet'
import { Button, Input, Notice } from './ui'

const OPENED = Date.now()
let signedUpNow = false
/** Emails were down a moment ago, so don't ask in the same visit. */
export const askNextTime = () => { signedUpNow = true }

/** For accounts let in while emails were down: asks for the code, once per app start, never in the middle of a workout. */
export default function ConfirmEmailPrompt() {
  const [later, setLater] = useState(signedUpNow)
  const { pathname } = useLocation()
  const me = useQuery({ queryKey: ['me'], queryFn: api.me, enabled: !DEMO })
  const setUser = useAuth((s) => s.setUser)
  const queryClient = useQueryClient()
  const confirmed = useRef(null)
  // The profile kept on the phone from last time can be older than the confirmation: wait for the server's answer.
  const asked = me.data?.confirmEmail && me.dataUpdatedAt > OPENED
  if (DEMO || later || !asked || me.data.gender === null || pathname === '/log') return null
  const closed = () => {
    setLater(true)
    if (!confirmed.current) return
    setUser(confirmed.current)
    queryClient.setQueryData(['me'], confirmed.current)
  }
  return (
    <SpringSheet open onClose={closed} label="Confirm your email">
      {(close) => <Steps known={me.data.email} close={close} onConfirmed={(account) => { confirmed.current = account; close() }} />}
    </SpringSheet>
  )
}

function Steps({ known, close, onConfirmed }) {
  const [email, setEmail] = useState(known)
  const [code, setCode] = useState('')
  const [sentAt, setSentAt] = useState(null)
  const wait = useWait(sentAt ?? 0)

  const send = useMutation({ mutationFn: () => api.sendEmailCode(email), onSuccess: () => { setSentAt(Date.now()); setCode(''); confirm.reset() } })
  const confirm = useMutation({
    mutationFn: (digits) => api.confirmEmail({ email, code: digits }),
    onSuccess: onConfirmed,
  })
  const type = (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 6)
    setCode(digits)
    if (confirm.isError) confirm.reset()
    if (digits.length === 6 && digits !== code) confirm.mutate(digits)
  }
  const error = confirm.error || send.error

  return (
    <>
      <h2 className="text-center text-xl font-bold">{sentAt ? 'Enter the code' : 'Confirm your email'}</h2>
      <p className="mt-1 text-center text-sm text-mute">{sentAt ? <>Sent to <span className="text-ink">{email}</span></> : 'So you can reset your password if you forget it.'}</p>
      <form className="mt-5" onSubmit={(e) => { e.preventDefault(); if (sentAt) confirm.mutate(code); else send.mutate() }}>
        {sentAt ? (
          <Input key="code" autoFocus required aria-label="6-digit code" value={code} onChange={type} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" placeholder="000000"
            className="num h-[56px]! rounded-2xl! pl-[.35em]! text-center text-[28px]! font-bold! tracking-[.35em]!" />
        ) : (
          <Input key="email" required type="email" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className="h-[50px]! rounded-[14px]! text-[17px]" />
        )}
        {error && <div className="mt-3"><Notice tone="error">{error.message}</Notice></div>}
        <Button type="submit" size="lg" className="mt-3 w-full" disabled={send.isPending || confirm.isPending || (sentAt != null && code.length < 6)}>
          {sentAt ? (confirm.isPending ? 'Checking…' : 'Confirm') : (send.isPending ? 'Sending…' : 'Send code')}
        </Button>
      </form>
      <div className="mt-2 flex justify-center">
        {sentAt && (
          <button type="button" disabled={wait > 0 || send.isPending} onClick={() => send.mutate()}
            className="press num h-11 px-5 text-sm font-semibold text-mute disabled:opacity-60">{wait > 0 ? `Resend in ${wait}s` : 'Resend'}</button>
        )}
        <button type="button" onClick={close} className="press h-11 px-5 text-sm font-semibold text-mute">Not now</button>
      </div>
    </>
  )
}
