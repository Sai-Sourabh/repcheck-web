// Admin page at /admin: its own login (set on the server), separate from user accounts.
import { useEffect, useState } from 'react'
import { DEMO } from '../api'
import Wordmark from '../components/Wordmark'
import { Button, Input, Notice, Panel } from '../components/ui'
import { ROWS, ROW_INSIDE } from '../components/rows'
import { copyText } from '../lib/copyText'
import { asText, busyText, feel, runSpeedTest, seconds } from '../lib/speedTest'
import { useAuth } from '../store'

const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
const KEY = 'repcheck-admin-token'
const readToken = () => { try { return sessionStorage.getItem(KEY) || '' } catch { return '' } }
const saveToken = (t) => { try { t ? sessionStorage.setItem(KEY, t) : sessionStorage.removeItem(KEY) } catch { /* private mode */ } }

async function call(path, { token, body } = {}) {
  const response = await fetch(BASE + path, {
    method: body ? 'POST' : 'GET',
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw Object.assign(new Error(data.message || 'Something went wrong. Try again.'), { status: response.status })
  return data
}

export default function Admin() {
  const [token, setToken] = useState(readToken)
  const signOut = () => { saveToken(''); setToken('') }
  return (
    <div className="mx-auto min-h-screen max-w-3xl px-4 pt-[calc(env(safe-area-inset-top)+20px)] pb-12">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-3">
          <Wordmark className="h-[20px] w-auto text-[#d42a2f]" />
          <span className="text-sm font-semibold text-mute">Admin</span>
        </span>
        {token && <Button variant="quiet" size="sm" onClick={signOut}>Sign out</Button>}
      </div>
      {DEMO
        ? <div className="mt-8"><Notice tone="warn">The admin page needs the live server. It doesn't work in demo mode.</Notice></div>
        : token ? <Stats token={token} onExpired={signOut} /> : <Login onToken={(t) => { saveToken(t); setToken(t) }} />}
    </div>
  )
}

function Login({ onToken }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      onToken((await call('/api/admin/login', { body: { username, password } })).token)
    } catch (err) {
      setError(err.status >= 502 ? 'The server is waking up. Try again in a minute.' : err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} className="mt-10 max-w-sm space-y-3">
      <h1 className="text-[28px] leading-8 font-bold">Admin sign in</h1>
      <p className="text-sm text-mute">This is separate from RepCheck accounts.</p>
      <label className="block text-sm font-medium">Username
        <Input className="mt-1" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
      </label>
      <label className="block text-sm font-medium">Password
        <Input className="mt-1" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </label>
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" variant="ink" size="lg" className="w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
    </form>
  )
}

function Stats({ token, onExpired }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const load = () => {
    setError('')
    call('/api/admin/stats', { token }).then(setData).catch((err) => (err.status === 401 ? onExpired() : setError(err.message)))
  }
  useEffect(load, [token]) // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <div className="mt-8 space-y-3"><Notice tone="error">{error}</Notice><Button variant="quiet" onClick={load}>Try again</Button></div>
  if (!data) return <p className="mt-8 text-sm text-mute">Loading… (the server can take a minute to wake up)</p>

  const tiles = [
    ['Signed up', data.totalUsers, `${data.newToday} today`],
    ['New this week', data.newLast7Days, `${data.newLast30Days} in 30 days`],
    ['Active this week', data.activeLast7Days, `${data.activeLast30Days} in 30 days`],
    ['Workouts logged', data.totalWorkouts, `${data.workoutsLast7Days} this week`],
    ['Use watch sync', data.watchSyncUsers, 'have sleep or steps synced'],
    ['Opened the demo', data.demoVisits ?? 0, `${data.demoVisitsLast7Days ?? 0} this week`],
  ]
  return (
    <div className="mt-6 space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tiles.map(([label, value, sub]) => (
          <Panel key={label} className="px-4 py-3">
            <p className="text-sm text-mute">{label}</p>
            <p className="num text-[32px] leading-9 font-bold">{value.toLocaleString()}</p>
            <p className="text-xs text-mute">{sub}</p>
          </Panel>
        ))}
      </div>
      <SpeedTest token={token} />
      <Bars title="Sign-ups, last 30 days" days={data.signupsLast30Days} />
      <Bars title="Workouts logged, last 30 days" days={data.workoutsLast30Days} />
      <Panel className="px-4 py-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-semibold">Opened the demo</h2>
          <span className="num text-sm text-mute">{(data.demoVisits ?? 0).toLocaleString()} total</span>
        </div>
        {(data.recentDemoVisits || []).length === 0 ? (
          <p className="mt-2 text-sm text-mute">Nobody yet.</p>
        ) : (
          <ul className={`mt-3 max-h-80 overflow-y-auto rounded-[14px] text-sm ${ROWS}`}>
            {data.recentDemoVisits.map((v, i) => (
              <li key={`${v.visitedAt}-${i}`} className={`flex justify-between gap-3 px-3.5 py-2.5 ${ROW_INSIDE}`}>
                <span className="truncate">{v.name}</span>
                <span className="num shrink-0 text-mute">{new Date(v.visitedAt).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel className="px-4 py-4">
        <h2 className="text-lg font-semibold">Latest sign-ups</h2>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="text-mute">
              <tr><th className="py-2 font-medium">Name</th><th className="font-medium">Email</th><th className="font-medium">Joined</th><th className="text-right font-medium">Workouts</th><th className="text-right font-medium">Last workout</th></tr>
            </thead>
            <tbody className="num">
              {data.recentUsers.map((u) => (
                <tr key={u.email} className="border-t border-line">
                  <td className="py-2 pr-3">{u.displayName}</td>
                  <td className="pr-3 text-mute">{u.email}</td>
                  <td className="pr-3">{new Date(u.joinedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  <td className="pr-3 text-right">{u.workouts}</td>
                  <td className="text-right">{u.lastWorkout ? new Date(u.lastWorkout).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : 'None yet'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  )
}

const FEEL = { quick: 'text-up', ok: 'text-same', slow: 'text-down' }

/** Acts as 1, 10, 20 and 30 people on the live server, from this phone. */
function SpeedTest({ token }) {
  const account = useAuth((s) => s.token)
  const [step, setStep] = useState('')
  const [rows, setRows] = useState([])
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const run = async () => {
    setError(''); setResult(null); setRows([]); setCopied(false); setStep('Starting')
    try {
      setResult(await runSpeedTest({ base: BASE, token: account, load: () => call('/api/admin/load', { token }), onStep: setStep, onRow: (row) => setRows((all) => [...all, row]) }))
    } catch (err) {
      setError(err.message)
    } finally {
      setStep('')
    }
  }
  return (
    <Panel className="px-4 py-4">
      <h2 className="text-lg font-semibold">Speed test</h2>
      <p className="mt-1 text-sm text-mute">Acts as 1, 10, 20 and 30 people on the live server. It only reads your own data and saves nothing. Takes about 2 minutes, and the app is slower for everyone while it runs. Keep this page open.</p>
      {rows.length > 0 && (
        <table className="num mt-3 w-full text-left text-sm">
          <thead className="text-mute"><tr><th className="py-2 font-medium">People</th><th className="font-medium">Today opens</th><th className="font-medium">A tap</th><th className="text-right font-medium">Failed</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.people} className="border-t border-line align-top">
                <td className="py-2 text-base font-bold">{r.people}</td>
                <td className="py-2"><span className={`text-base font-bold ${FEEL[feel(r)]}`}>{seconds(r.open)}</span><span className="block text-xs text-mute">slowest {seconds(r.openMax)}</span></td>
                <td className="py-2"><span className="text-base font-bold">{seconds(r.tap)}</span><span className="block text-xs text-mute">slow ones {seconds(r.tapSlow)}</span></td>
                <td className={`py-2 text-right ${r.failed ? 'font-bold text-down' : 'text-mute'}`}>{r.failed} of {r.requests}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {rows.at(-1)?.busy && <p className="mt-2 text-sm text-mute">While {rows.at(-1).people} opened it: {busyText(rows.at(-1).busy)}.</p>}
      {step && <p className="mt-3 text-sm font-semibold" role="status">{step}…</p>}
      {result?.stopped && <div className="mt-3"><Notice tone="warn">Stopped early: the server was struggling, so more people would only slow it for everyone.</Notice></div>}
      {error && <div className="mt-3"><Notice tone="error">{error}</Notice></div>}
      {!account && <div className="mt-3"><Notice tone="warn">Sign in to RepCheck in this browser first, then come back here.</Notice></div>}
      <div className="mt-4 flex gap-2">
        <Button variant="ink" disabled={!!step || !account} onClick={run}>{step ? 'Running' : result ? 'Run again' : 'Run speed test'}</Button>
        {result && <Button variant="quiet" onClick={() => copyText(asText(result)).then(setCopied)}>{copied ? 'Copied' : 'Copy results'}</Button>}
      </div>
    </Panel>
  )
}

function Bars({ title, days }) {
  const max = Math.max(1, ...days.map((d) => d.count))
  const total = days.reduce((a, d) => a + d.count, 0)
  return (
    <Panel className="px-4 py-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        <span className="num text-sm text-mute">{total} total</span>
      </div>
      <div className="mt-3 flex h-28 items-end gap-[3px]" role="img" aria-label={`${title}: ${total} total`}>
        {days.map((d) => (
          <div key={d.date} title={`${d.date}: ${d.count}`} className="flex-1 rounded-t-[3px] bg-ink"
            style={{ height: `${d.count ? Math.max(6, (d.count / max) * 100) : 2}%`, opacity: d.count ? 1 : 0.15 }} />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-mute"><span>30 days ago</span><span>Today</span></div>
    </Panel>
  )
}
