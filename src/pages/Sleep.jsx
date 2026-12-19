import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { DEMO, api } from '../api'
import { BAND, hoursMinutes } from '../api/sleep'
import { dayMonth, shortDate } from '../format'
import Heatmap from '../components/Heatmap'
import { Async, Button, Empty, Notice, Panel, PanelHead } from '../components/ui'
import { APK_URL, NATIVE, connectHealth, connectSamsung, healthStatus, invalidateAfterSync, lastNativeError, lastSyncedAt, openHealthSettings, samsungStatus, syncHealth } from '../native/health'

const SYNC_URL = `${(import.meta.env.VITE_API_URL || 'https://repcheck-api.onrender.com').replace(/\/$/, '')}/api/sync/health`
const SOURCE = { HEALTH_CONNECT: 'Health Connect (Galaxy Watch)', APPLE_HEALTH: 'Apple Health' }
const clock = (iso) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

function LastNight({ night, week }) {
  const band = BAND[night.band]
  const counts = { GOOD: 0, OKAY: 0, BAD: 0 }
  week.forEach((n) => { counts[n.band] += 1 })
  const average = Math.round(week.reduce((s, n) => s + n.asleepMinutes, 0) / week.length)
  return (
    <div className="grid gap-4 px-4 pb-4 sm:grid-cols-[auto_1fr] sm:items-center">
      <div className="flex items-baseline gap-3">
        <span className={`num text-6xl leading-none font-extrabold ${band.text}`}>{night.score}</span>
        <span>
          <span className={`block font-semibold ${band.text}`}>{band.label}</span>
          <span className="block text-sm text-mute">{night.date === week.at(-1)?.date ? 'Last night' : shortDate(night.date)}</span>
        </span>
      </div>
      <div className="text-sm text-mute">
        <p><span className="font-semibold text-ink">{hoursMinutes(night.asleepMinutes)}</span> asleep out of {hoursMinutes(Math.round((new Date(night.wakeTime) - new Date(night.bedTime)) / 60000))} in bed, {clock(night.bedTime)} to {clock(night.wakeTime)}</p>
        <p>
          {night.deepMinutes != null
            ? `Deep ${hoursMinutes(night.deepMinutes)}, REM ${hoursMinutes(night.remMinutes)}, awake ${night.awakeMinutes} min`
            : `Awake ${night.awakeMinutes} min. No sleep stages from this watch.`}
        </p>
        <p>Last {week.length} nights: {hoursMinutes(average)} on average, {counts.GOOD} good, {counts.OKAY} okay, {counts.BAD} bad.</p>
      </div>
    </div>
  )
}

export function SleepPanel() {
  const sleep = useQuery({ queryKey: ['sleep'], queryFn: () => api.sleep(371) })
  return (
    <Panel>
      <PanelHead title="Sleep" hint="From your watch. Green is a good night, yellow okay, red bad." />
      <Async query={sleep} empty={<Empty title="No sleep yet">Connect your watch below. Nights show up after the first sync.</Empty>}>
        {(nights) => (
          <>
            <LastNight night={nights.at(-1)} week={nights.slice(-7)} />
            <Heatmap
              days={nights}
              colorFor={(day) => (day.band ? BAND[day.band].color : 'var(--color-heat-0)')}
              titleFor={(day) => (day.band ? `${shortDate(day.date)}: ${BAND[day.band].label.toLowerCase()}, ${hoursMinutes(day.asleepMinutes)} (score ${day.score})` : `${shortDate(day.date)}: no data`)}
              legend={
                <>
                  {['BAD', 'OKAY', 'GOOD'].map((b) => (
                    <span key={b} className="flex items-center gap-1">
                      <span className="h-[11px] w-[11px] rounded-[3px]" style={{ background: BAND[b].color }} />{BAND[b].label}
                    </span>
                  ))}
                  <span className="flex items-center gap-1"><span className="h-[11px] w-[11px] rounded-[3px]" style={{ background: 'var(--color-heat-0)' }} />No data</span>
                </>
              }
            />
          </>
        )}
      </Async>
    </Panel>
  )
}

function CopyRow({ label, value }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
    }
  }
  return (
    <div>
      <p className="text-sm font-medium text-mute">{label}</p>
      <div className="mt-1 flex items-center gap-2">
        <code className="min-w-0 flex-1 overflow-x-auto rounded-md border border-line bg-field px-3 py-2 text-sm whitespace-nowrap">{value}</code>
        <Button variant="quiet" size="sm" onClick={copy}>{copied ? 'Copied' : 'Copy'}</Button>
      </div>
    </div>
  )
}

const IPHONE_STEPS = [
  'Open Shortcuts and make a new shortcut called "RepCheck sync".',
  'Add "Find Health Samples": type Sleep Analysis, Start Date is in the last 1 day.',
  'Add "Repeat with Each" on those samples. Inside it add a "Dictionary" with three text keys: start = Repeat Item, Start Date; end = Repeat Item, End Date; stage = Repeat Item, Value. Set both dates to the ISO 8601 format with time. Then "Add to Variable" called Sleep.',
  'After the repeat, add "Find Health Samples": type Steps, Start Date is today, then "Calculate Statistics": Sum.',
  'Add "Get Contents of URL" with the address above, method POST, headers X-Sync-Key = your key and Content-Type = application/json. Request body JSON: source (text) APPLE_HEALTH; steps (array) holding one dictionary with date (text, today as yyyy-MM-dd) and count (number, the Sum); sleep (array) = the Sleep variable.',
  'In the Automation tab, run "RepCheck sync" every day at 9:00 (last night\'s sleep) and at 23:00 (the day\'s steps). Choose Run Immediately.',
]

function LastNativeError() {
  const q = useQuery({ queryKey: ['native-error'], queryFn: lastNativeError, retry: false, gcTime: 0 })
  if (!q.data) return null
  return (
    <details className="rounded-xl bg-chalk p-3 text-xs">
      <summary className="cursor-pointer text-sm font-semibold">Last app error (send this to fix it)</summary>
      <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-all text-mute">{q.data}</pre>
    </details>
  )
}

function SamsungScoreControl() {
  const status = useQuery({ queryKey: ['samsung-status'], queryFn: samsungStatus, retry: false, gcTime: 0 })
  const connect = useMutation({ mutationFn: connectSamsung, onSettled: () => status.refetch() })
  const s = status.data
  if (!s?.installed) return null
  return (
    <div className="rounded-xl bg-chalk p-3 text-sm">
      <p className="font-semibold">Samsung Health score and steps</p>
      {s.granted ? (
        <p className="mt-1 text-mute">On. Sleep scores and steps match Samsung Health exactly.</p>
      ) : (
        <>
          <p className="mt-1 text-mute">Show Samsung Health's own sleep score and step count. First turn on Developer Mode (Samsung Health Data SDK) in Samsung Health: Settings, About Samsung Health, tap the version 10 times.</p>
          <Button size="sm" className="mt-2" onClick={() => connect.mutate()} disabled={connect.isPending}>Use Samsung Health's numbers</Button>
          {connect.isError && <p className="mt-2 text-down">Samsung Health said no: {connect.error.message}. Check Developer Mode is on, then try again.</p>}
        </>
      )}
    </div>
  )
}

function HealthConnectControls() {
  const queryClient = useQueryClient()
  const status = useQuery({ queryKey: ['health-status'], queryFn: healthStatus, retry: false, gcTime: 0 })
  const connect = useMutation({ mutationFn: connectHealth, onSuccess: () => status.refetch() })
  const [step, setStep] = useState(null)
  const sync = useMutation({ mutationFn: () => syncHealth(setStep), onSuccess: () => invalidateAfterSync(queryClient), onSettled: () => setStep(null) })
  const last = lastSyncedAt()
  return (
    <div className="mt-2 space-y-3">
      <Async query={status}>
        {(s) => !s.available ? (
          <Notice tone="warn">Health Connect is not available on this phone{s.reason ? ` (${s.reason})` : ''}. Install Health Connect from the Play Store, then come back.</Notice>
        ) : !s.connected ? (
          <>
            <p className="text-sm text-mute">Allow RepCheck to read steps and sleep. It reads nothing else and never writes.</p>
            <Button size="sm" onClick={() => connect.mutate()} disabled={connect.isPending}>Connect Health Connect</Button>
          </>
        ) : (
          <>
            <p className="text-sm">Connected. Syncs when you open the app{last ? `, last ${new Date(last).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}.</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => sync.mutate()} disabled={sync.isPending}>{sync.isPending ? 'Syncing…' : 'Sync now'}</Button>
              <Button variant="quiet" size="sm" onClick={() => openHealthSettings()}>Health Connect settings</Button>
            </div>
            <SamsungScoreControl />
            <LastNativeError />
            {sync.isPending && step && <p className="text-sm text-mute" role="status">{step}</p>}
            {sync.isSuccess && <Notice tone="ok">Synced {sync.data.nights.length} {sync.data.nights.length === 1 ? 'night' : 'nights'} and {sync.data.stepsDays} days of steps.</Notice>}
            {sync.isSuccess && sync.data.sources && (
              <div className="rounded-xl bg-chalk p-3 text-sm">
                <p className="font-semibold">Steps today, by app</p>
                <ul className="mt-1">
                  {sync.data.sources.apps.map((a) => <li key={a.name} className="flex justify-between gap-3"><span className="min-w-0 truncate">{a.name}</span><span className="num shrink-0">{a.steps.toLocaleString()}</span></li>)}
                </ul>
                <p className="mt-1 text-mute">Counting from: {sync.data.sources.used === 'watch' ? 'your watch only' : sync.data.sources.used}. Apps are never added together.</p>
              </div>
            )}
          </>
        )}
      </Async>
      {(connect.isError || sync.isError) && <Notice tone="error">{(connect.error || sync.error).message}</Notice>}
    </div>
  )
}

export function WatchSyncPanel({ apple = true }) {
  const queryClient = useQueryClient()
  const status = useQuery({ queryKey: ['sync-status'], queryFn: api.syncStatus })
  const [key, setKey] = useState(null)
  const create = useMutation({
    mutationFn: api.createSyncKey,
    onSuccess: (data) => { setKey(data.key); queryClient.invalidateQueries({ queryKey: ['sync-status'] }) },
  })
  const remove = useMutation({
    mutationFn: api.deleteSyncKey,
    onSuccess: () => { setKey(null); queryClient.invalidateQueries({ queryKey: ['sync-status'] }) },
  })

  return (
    <Panel>
      <PanelHead title="Watch sync" hint="Steps and sleep come straight from your watch. Nothing to type in." />
      <Async query={status}>
        {(s) => (
          <div className="space-y-5 px-4 pb-4">
            <p className="text-sm">
              {s.lastNight
                ? <>Last synced night <span className="font-semibold">{dayMonth(s.lastNight)}</span> from {SOURCE[s.lastSource] || s.lastSource}.</>
                : <span className="text-mute">Not synced yet.</span>}
            </p>

            <section>
              <h3 className="font-semibold">Galaxy Watch and other Android watches</h3>
              {NATIVE ? <HealthConnectControls /> : (
                <>
                  <p className="mt-1 text-sm text-mute">The RepCheck Android app reads steps and sleep from Health Connect and syncs them on its own every time you open it.</p>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-mute">
                    <li>In Samsung Health, open Settings, then Health Connect, and allow Samsung Health to share steps and sleep.</li>
                    <li>Download the app on your phone and allow your browser to install it.</li>
                    <li>Open RepCheck, sign in, go to Activity and tap Connect Health Connect.</li>
                  </ol>
                  <a href={APK_URL} className="mt-3 inline-block"><Button size="sm">Download the Android app</Button></a>
                </>
              )}
            </section>

            {apple && <section>
              <h3 className="font-semibold">Apple Watch</h3>
              <p className="mt-1 text-sm text-mute">An iPhone Shortcut sends last night&apos;s sleep and the day&apos;s steps every morning and evening. It needs a sync key: it can only send data here, never read it.</p>
              {DEMO && <div className="mt-3"><Notice tone="info">Sync keys work with a real account, not demo data.</Notice></div>}
              <div className="mt-3 space-y-3">
                {key && (
                  <>
                    <Notice tone="warn">Copy your key now. It is shown only once.</Notice>
                    <CopyRow label="Your sync key" value={key} />
                  </>
                )}
                <CopyRow label="Sync address" value={SYNC_URL} />
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => create.mutate()} disabled={create.isPending}>
                    {s.hasKey ? 'Make a new key' : 'Create sync key'}
                  </Button>
                  {s.hasKey && <Button variant="quiet" size="sm" onClick={() => remove.mutate()} disabled={remove.isPending}>Turn off the key</Button>}
                </div>
                {s.hasKey && !key && <p className="text-sm text-mute">A key is active{s.keyLastUsedAt ? `, last used ${shortDate(s.keyLastUsedAt.slice(0, 10))}` : ', not used yet'}. Making a new one stops the old one.</p>}
                {(create.isError || remove.isError) && <Notice tone="error">{(create.error || remove.error).message}</Notice>}
              </div>
              <details className="mt-4 rounded-md border border-line">
                <summary className="cursor-pointer px-3 py-2 text-sm font-semibold">Set up the iPhone Shortcut</summary>
                <ol className="list-decimal space-y-2 px-3 pt-1 pb-3 pl-8 text-sm text-mute">
                  {IPHONE_STEPS.map((step) => <li key={step}>{step}</li>)}
                </ol>
              </details>
            </section>}
          </div>
        )}
      </Async>
    </Panel>
  )
}
