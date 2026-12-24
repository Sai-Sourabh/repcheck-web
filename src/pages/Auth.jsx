import Wordmark from '../components/Wordmark'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { api, enterDemo, forgetDemoAsked } from '../api'
import { GENDERS } from '../lib/figure'
import { askNextTime } from '../components/ConfirmEmailPrompt'
import { EnterCode, ForgotPassword } from '../components/EmailCode'
import IphoneSteps from '../components/IphoneSteps'
import { clearFlow, readFlow, saveFlow } from '../lib/codeFlow'
import { appOffer, iphoneGuide } from '../lib/getApp'
import { APK_URL, NATIVE } from '../native/health'
import { useAuth, usePrefs } from '../store'
import './auth.css'

// Scrolling board behind the form: [lift, set, trend class, change]
const BOARD = [
  ['Bench press', '82.5 × 6', 'u', '▲ +2.5'], ['Squat', '120 × 5', 'u', '▲ +5'], ['Pull-ups', 'BW × 10', 'd', '▼ −2 reps'],
  ['Overhead press', '50 × 8', 's', '■ same'], ['Romanian deadlift', '100 × 8', 'u', '▲ +1 rep'], ['Incline DB press', '30 × 10', 'u', '▲ +2'],
  ['Lat pulldown', '65 × 12', 's', '■ same'], ['Leg press', '200 × 10', 'u', '▲ +20'], ['Barbell row', '70 × 8', 'd', '▼ −2.5'],
  ['Hip thrust', '140 × 8', 'u', '▲ +10'], ['Lateral raise', '12 × 15', 'u', '▲ +1 rep'], ['Hack squat', '110 × 8', 's', '■ same'],
]
// The live row flips through sessions like a departures board.
const LIVE = [
  ['Bench press', '82.5 kg × 6', '▲ +2.5 kg', 'u'], ['Squat', '120 kg × 5', '▲ +5 kg', 'u'],
  ['Pull-ups', 'BW × 10', '▼ −2 reps', 'd'], ['Overhead press', '50 kg × 8', '■ Same as last time', 's'],
]

const systemMode = () => (window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function Board() {
  const rows = useMemo(() => {
    const phone = window.innerWidth <= 640
    const count = phone ? Math.ceil(window.innerHeight / 33) : window.innerHeight > 700 ? 9 : 7
    return Array.from({ length: count }, (_, r) => {
      const k = r % BOARD.length
      return { items: BOARD.slice(k).concat(BOARD.slice(0, k)), t: `${70 + (r * 17) % 50}s`, delay: `${r * 60}ms, 0s` }
    })
  }, [])
  return (
    <div className="board" aria-hidden="true">
      {rows.map((row, r) => (
        <div key={r} className="row" style={{ '--t': row.t, animationDelay: row.delay }}>
          {[0, 1].map((copy) => row.items.map(([name, set, c, change]) => (
            <span key={`${copy}${name}`}>{name.toUpperCase()} <b>{set}</b> <span className={c}>{change}</span></span>
          )))}
        </div>
      ))}
    </div>
  )
}

function LiveRow() {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (reduceMotion()) return
    const id = setInterval(() => setI((n) => (n + 1) % LIVE.length), 2600)
    return () => clearInterval(id)
  }, [])
  const [lift, set, change, c] = LIVE[i]
  return (
    <div className="auth-live up-in" style={{ animationDelay: '.2s' }} aria-hidden="true">
      <span><span className="lift">{lift}</span><span key={i} className="val">{set}</span></span>
      <span className={`delta ${c}-soft`}>{change}</span>
    </div>
  )
}

const Sun = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
)
const Moon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
  </svg>
)

// On phones, tell the board how much room is free above and below the form so it shows only there.
function useFreeSpace() {
  useEffect(() => {
    const fit = () => {
      const root = document.querySelector('.auth'), col = document.querySelector('.auth-col')
      if (!root || !col) return
      const h = root.clientHeight, r = col.getBoundingClientRect(), top = root.getBoundingClientRect().top
      root.style.setProperty('--top', `${Math.max(0, ((r.top - top - 28) / h) * 100)}%`)
      const below = ((top + h - r.bottom - 28) / h) * 100
      root.style.setProperty('--bottom', `${below > 0 ? below : -6}%`) // -6 takes the fade off the screen too
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(document.querySelector('.auth-col'))
    addEventListener('resize', fit)
    return () => { ro.disconnect(); removeEventListener('resize', fit) }
  }, [])
}

const findOffer = () => appOffer({
  native: NATIVE, ua: navigator.userAgent,
  standalone: navigator.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches,
})

/** Opened in a phone browser: offer the app itself, in the live row's place so the login stays where it was. */
function GetApp({ offer }) {
  const [started, setStarted] = useState(false)
  if (!offer) return <LiveRow />
  const android = offer === 'android'
  const guide = iphoneGuide(navigator.userAgent)
  return (
    <section className="auth-app up-in" style={{ animationDelay: '.2s' }} aria-label="Get the app">
      <img src="/icon-192.png" alt="" width="46" height="46" />
      <div>
        <strong>Get the app</strong>
        <p aria-live="polite">{!android ? (guide === 'elsewhere' ? 'Free. Add it from Safari' : 'Free, for iPhone')
          : started ? 'Open the file when it finishes. If Android asks, allow your browser to install it.' : 'Free, for Android'}</p>
      </div>
      {android ? <a href={APK_URL} onClick={() => setStarted(true)}>Download</a>
        : <button type="button" aria-haspopup="dialog" onClick={() => setStarted(true)}>Add</button>}
      {!android && started && <IphoneSteps guide={guide} onClose={() => setStarted(false)} />}
    </section>
  )
}

function DemoEntry() {
  const [asking, setAsking] = useState(false)
  const [name, setName] = useState('')
  const input = useRef(null)
  useEffect(() => {
    if (!asking) return undefined
    input.current?.focus()
    const onKey = (e) => { if (e.key === 'Escape') setAsking(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [asking])
  return (
    <section className="up-in text-center" style={{ animationDelay: '.4s' }}>
      <button type="button" onClick={() => setAsking(true)} className="auth-demo">Try the demo</button>
      <p className="auth-fine">Sample workouts, no account needed.</p>
      {asking && createPortal(
        <div className="auth-sheet" onClick={(e) => { if (e.target === e.currentTarget) setAsking(false) }}>
          <form role="dialog" aria-modal="true" aria-label="Open the demo" className="auth-card auth-form auth-sheet-card text-left"
            onSubmit={(e) => { e.preventDefault(); enterDemo(name) }}>
            <label>Your name<input ref={input} required value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" placeholder="What should we call you?" maxLength={40} /></label>
            <button className="auth-go" type="submit">Open the demo</button>
          </form>
        </div>,
        // Outside the animated column (a transform there would trap a fixed overlay), still inside .auth for its colours.
        document.querySelector('.auth') || document.body,
      )}
    </section>
  )
}

export default function Auth() {
  const signIn = useAuth((s) => s.signIn)
  const colorMode = usePrefs((s) => s.colorMode)
  const setColorMode = usePrefs((s) => s.setColorMode)
  const mode = colorMode ?? systemMode()
  const [tab, setTab] = useState('login')
  const [form, setForm] = useState({ email: '', password: '', displayName: '', gender: '' })
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const signup = tab === 'register'
  const [offer] = useState(findOffer)
  useFreeSpace()

  const options = useQuery({ queryKey: ['auth-options'], queryFn: api.authOptions, retry: false })
  const [flow, setFlow] = useState(readFlow) // waiting for a code from an email
  const [forgot, setForgot] = useState(false)
  const done = (session) => {
    clearFlow(); forgetDemoAsked()
    if (session.user?.confirmEmail && (signup || flow)) askNextTime()
    signIn(session)
  }
  const back = () => { clearFlow(); setFlow(null); setForgot(false); submit.reset() }

  const submit = useMutation({
    mutationFn: () => (signup ? api.signup({ ...form, gender: form.gender || null }) : api.login({ email: form.email, password: form.password })),
    onSuccess: (answer) => {
      if (answer.codeSent) setFlow(saveFlow({ kind: 'signup', ...form }))
      else done(answer.session || answer)
    },
  })

  // Match the page behind the login screen (overscroll, status bar) to the mode.
  useEffect(() => {
    const root = document.documentElement
    const prev = root.style.backgroundColor
    root.style.backgroundColor = mode === 'light' ? '#f1f1ef' : '#121212'
    return () => { root.style.backgroundColor = prev }
  }, [mode])

  const chooseTab = (next) => { setTab(next); submit.reset() }
  const next = mode === 'light' ? 'dark' : 'light'

  return (
    <div className={`auth ${offer === 'iphone' ? 'keep-bar' : ''}`} data-mode={mode}>
      <Board />
      <main className="auth-main">
        <div className="auth-col">
          <div className="auth-top up-in">
            <span className="auth-logo"><Wordmark className="h-[22px] w-auto" /></span>
            <button type="button" className="auth-mode" onClick={() => setColorMode(next)}
              aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`}>
              {mode === 'light' ? <Moon /> : <Sun />}
            </button>
          </div>
          <h1 className="up-in" style={{ animationDelay: '.1s' }}>Your lifts, on the board.</h1>
          <GetApp offer={offer} />
          {flow || forgot ? (
            <section className="auth-card">
              {flow ? <EnterCode key={flow.kind} flow={flow} password={flow.kind === 'signup' ? form.password : ''} onFlow={setFlow} onDone={done} onBack={back} />
                : <ForgotPassword email={form.email} onSent={setFlow} onBack={back} />}
            </section>
          ) : (
          <section className="auth-card up-in" style={{ animationDelay: '.3s' }}>
            <div className="auth-tabs" role="tablist" aria-label="Account">
              <button type="button" role="tab" aria-selected={!signup} onClick={() => chooseTab('login')}>Log in</button>
              <button type="button" role="tab" aria-selected={signup} onClick={() => chooseTab('register')}>Create account</button>
            </div>
            <form className="auth-form" onSubmit={(e) => { e.preventDefault(); submit.mutate() }}>
              {signup && (
                <label>Name<input required value={form.displayName} onChange={set('displayName')} autoComplete="name" placeholder="Your name" /></label>
              )}
              <label>Email<input required type="email" value={form.email} onChange={set('email')} autoComplete="email" placeholder="you@example.com" /></label>
              <label>{signup ? 'Password (8 characters or more)' : 'Password'}
                <input required type="password" minLength={signup ? 8 : undefined} value={form.password} onChange={set('password')}
                  autoComplete={signup ? 'new-password' : 'current-password'} placeholder="Password" />
              </label>
              {signup && (
                <fieldset className="auth-seg">
                  <legend>Gender</legend>
                  {GENDERS.map(([id, label]) => (
                    <label key={id}><input type="radio" name="gender" required value={id} checked={form.gender === id} onChange={set('gender')} /><span>{label}</span></label>
                  ))}
                </fieldset>
              )}
              {!signup && options.data?.emailCodes && <div className="auth-links end"><button type="button" onClick={() => setForgot(true)}>Forgot password?</button></div>}
              {submit.isError && <p className="auth-error" role="alert">{submit.error.message}</p>}
              <button className="auth-go" type="submit" disabled={submit.isPending}>
                {submit.isPending ? (signup ? 'Creating account…' : 'Logging in…') : (signup ? 'Create account' : 'Log in')}
              </button>
            </form>
            <p className="auth-fine">Green: new best. Yellow: none for a while. Red: down twice.</p>
          </section>
          )}
          <DemoEntry />
        </div>
      </main>
    </div>
  )
}
