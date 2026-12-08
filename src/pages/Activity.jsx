import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { DEMO, api } from '../api'
import { parseIso, today } from '../api/math'
import { dayMonth, num, shortDate, titleCase } from '../format'
import { useAuth } from '../store'
import { useColorMode } from '../components/ThemePicker'
import { usePrefs } from '../store'
import { SleepPanel, WatchSyncPanel } from './Sleep'
import StepBuddy from '../components/StepBuddy'
import { Async, Button, CountUp, Empty, Field, Input, Notice, PageTitle, Panel, PanelHead, Select } from '../components/ui'

const ACTIVITIES = ['WALK', 'RUN', 'CYCLE', 'SWIM', 'OTHER']
const numberOrNull = (v) => (v === '' || v == null ? null : Number(v))

function Steps() {
  const queryClient = useQueryClient()
  const week = useQuery({ queryKey: ['steps-week'], queryFn: () => api.stepsWeek() })
  const [steps, setSteps] = useState('')
  const [date, setDate] = useState(today())
  const add = useMutation({
    mutationFn: () => api.logCardio({ activityType: 'WALK', steps: Number(steps), sessionDate: date }),
    onSuccess: () => { setSteps(''); queryClient.invalidateQueries() },
  })

  return (
    <Panel>
      <PanelHead title="Steps" />
      <Async query={week}>
        {(data) => {
          const daily = Math.round(data.goal / 7 / 100) * 100
          const todayIso = today()
          const todaySteps = data.days.find((d) => d.date === todayIso)?.steps || 0
          const left = Math.max(0, daily - todaySteps)
          const pct = Math.min(1, todaySteps / daily)
          const peak = Math.max(daily * 1.25, ...data.days.map((d) => d.steps))
          const tone = (steps) => (steps >= daily ? 'bg-up' : steps >= daily * 0.6 ? 'bg-same' : 'bg-down')
          const R = 58, C = 2 * Math.PI * R
          return (
            <div className="grid gap-6 px-4 pb-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
              {/* Today's ring, with the step buddy beside it */}
              <div className="flex items-center justify-center gap-3">
                <div className="relative h-40 w-40" role="progressbar" aria-label="Steps today" aria-valuemin={0} aria-valuemax={daily} aria-valuenow={Math.min(todaySteps, daily)}>
                  <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" aria-hidden="true">
                    <circle cx="70" cy="70" r={R} fill="none" stroke="var(--color-plate-soft)" strokeWidth="14" />
                    <circle cx="70" cy="70" r={R} fill="none" stroke={todaySteps >= daily ? 'var(--color-up)' : todaySteps >= 3000 ? 'var(--color-same)' : 'var(--color-down)'} strokeWidth="14" strokeLinecap="round"
                      strokeDasharray={C} strokeDashoffset={C * (1 - pct)} style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(.2,.8,.2,1)' }} />
                  </svg>
                  <div className="absolute inset-0 grid place-content-center text-center">
                    <span className="num text-[28px] leading-none font-bold"><CountUp value={todaySteps} digits={0} /></span>
                    <span className="mt-1 text-xs text-mute">of {num(daily, 0)} today</span>
                  </div>
                </div>
                <StepBuddy steps={todaySteps} goal={daily} className="h-24 w-28" />
              </div>

              <div className="min-w-0">
                <p className="font-semibold">{left === 0 ? 'Goal hit for today. Put your feet up.' : `${num(left, 0)} to go today`}</p>
                <p className="text-sm text-mute">This week, day by day.</p>
                {/* Daily bars against the daily target */}
                <div className="relative mt-4 h-32" aria-hidden="true">
                  <div className="absolute inset-x-0 border-t border-dashed border-mute/60" style={{ bottom: `${(daily / peak) * 100}%` }}>
                    <span className="absolute -top-4 right-0 text-[11px] text-mute">{num(daily / 1000, 1)}k a day</span>
                  </div>
                  <div className="grid h-full grid-cols-7 items-end gap-2">
                    {data.days.map((d) => {
                      const future = d.date > todayIso
                      return (
                        <div key={d.date} className="flex h-full flex-col items-center justify-end gap-1">
                          {d.steps > 0 && <span className="num text-[11px] font-semibold">{num(d.steps / 1000, 1)}k</span>}
                          <div className={`grow-y w-full rounded-md ${future ? 'border border-dashed border-line' : d.steps ? tone(d.steps) : 'bg-plate-soft'} ${d.date === todayIso ? 'ring-2 ring-ink ring-offset-2 ring-offset-panel' : ''}`}
                            style={{ height: future ? '18%' : `${Math.max(4, (d.steps / peak) * 100)}%` }} />
                        </div>
                      )
                    })}
                  </div>
                </div>
                <div className="mt-1.5 grid grid-cols-7 gap-2 text-center text-xs text-mute">
                  {data.days.map((d) => <span key={d.date} className={d.date === todayIso ? 'font-bold text-ink' : ''}>{parseIso(d.date).toLocaleDateString('en-GB', { weekday: 'narrow' })}</span>)}
                </div>
                <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-mute">
                  <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-up" />Daily target hit</span>
                  <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-same" />Close</span>
                  <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-down" />Short</span>
                </p>
              </div>
            </div>
          )
        }}
      </Async>
      <form className="flex flex-wrap items-end gap-3 border-t border-line p-4" onSubmit={(e) => { e.preventDefault(); add.mutate() }}>
        <Field label="Steps" className="w-32"><Input required type="number" inputMode="numeric" min="1" max="200000" value={steps} onChange={(e) => setSteps(e.target.value)} placeholder="8500" /></Field>
        <Field label="Day"><Input type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value || today())} /></Field>
        <Button type="submit" disabled={add.isPending}>Add steps</Button>
        {add.isError && <div className="w-full"><Notice tone="error">{add.error.message}</Notice></div>}
      </form>
    </Panel>
  )
}

function Cardio() {
  const queryClient = useQueryClient()
  const list = useQuery({ queryKey: ['cardio'], queryFn: () => api.listCardio(30) })
  const [form, setForm] = useState({ activityType: 'RUN', distanceKm: '', durationMinutes: '', avgHeartRate: '', sessionDate: today() })
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const add = useMutation({
    mutationFn: () => api.logCardio({
      activityType: form.activityType, sessionDate: form.sessionDate, distanceKm: numberOrNull(form.distanceKm),
      durationMinutes: numberOrNull(form.durationMinutes), avgHeartRate: numberOrNull(form.avgHeartRate),
    }),
    onSuccess: () => { setForm({ ...form, distanceKm: '', durationMinutes: '', avgHeartRate: '' }); queryClient.invalidateQueries() },
  })
  const remove = useMutation({ mutationFn: api.deleteCardio, onSuccess: () => queryClient.invalidateQueries() })
  const sessions = (list.data || []).filter((c) => c.distanceKm != null || c.durationMinutes != null)

  return (
    <Panel>
      <PanelHead title="Cardio" hint="Runs, rides and swims from the last 30 days." />
      <form className="grid grid-cols-2 gap-3 px-4 pb-4 sm:grid-cols-6" onSubmit={(e) => { e.preventDefault(); add.mutate() }}>
        <Field label="Type">
          <Select value={form.activityType} onChange={set('activityType')}>{ACTIVITIES.map((a) => <option key={a} value={a}>{titleCase(a)}</option>)}</Select>
        </Field>
        <Field label="Distance (km)"><Input type="number" inputMode="decimal" min="0" step="0.1" value={form.distanceKm} onChange={set('distanceKm')} /></Field>
        <Field label="Minutes"><Input required type="number" inputMode="numeric" min="1" value={form.durationMinutes} onChange={set('durationMinutes')} /></Field>
        <Field label="Avg heart rate"><Input type="number" inputMode="numeric" min="30" max="250" value={form.avgHeartRate} onChange={set('avgHeartRate')} /></Field>
        <Field label="Day"><Input type="date" max={today()} value={form.sessionDate} onChange={set('sessionDate')} /></Field>
        <div className="flex items-end"><Button type="submit" className="w-full" disabled={add.isPending}>Log cardio</Button></div>
        {add.isError && <div className="col-span-full"><Notice tone="error">{add.error.message}</Notice></div>}
      </form>
      <Async query={list}>
        {() => sessions.length === 0 ? <div className="border-t border-line"><Empty title="No cardio logged in the last 30 days" /></div> : (
          <ul className="border-t border-line">
            {sessions.slice(0, 8).map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5 last:border-0">
                <span className="min-w-0">
                  <span className="block font-semibold">{titleCase(c.activityType)}{c.distanceKm ? `, ${num(c.distanceKm)} km` : ''}</span>
                  <span className="block truncate text-sm text-mute">
                    {shortDate(c.sessionDate)}{c.durationMinutes ? `, ${c.durationMinutes} min` : ''}
                    {c.paceMinPerKm ? `, ${num(c.paceMinPerKm, 2)} min/km` : ''}{c.avgHeartRate ? `, ${c.avgHeartRate} bpm` : ''}
                  </span>
                </span>
                <Button variant="danger" size="sm" onClick={() => remove.mutate(c.id)}>Delete</Button>
              </li>
            ))}
          </ul>
        )}
      </Async>
    </Panel>
  )
}

function BodyWeight() {
  const queryClient = useQueryClient()
  const logs = useQuery({ queryKey: ['body-weight'], queryFn: () => api.listBodyWeight(180) })
  const [weight, setWeight] = useState('')
  const add = useMutation({
    mutationFn: () => api.logBodyWeight({ weightKg: Number(weight) }),
    onSuccess: () => { setWeight(''); queryClient.invalidateQueries() },
  })
  return (
    <Panel>
      <PanelHead title="Body weight" hint="One entry per day. Logging again today replaces it." />
      <Async query={logs}>
        {(data) => data.length < 2 ? <Empty title="Log a couple of weigh-ins to see the trend" /> : (
          <>
            <p className="px-4 pb-2 text-mute">
              <span className="num text-4xl font-bold text-ink">{num(data.at(-1).weightKg)}</span> kg now,{' '}
              {num(Math.abs(data.at(-1).weightKg - data[0].weightKg))} kg {data.at(-1).weightKg >= data[0].weightKg ? 'up' : 'down'} since {dayMonth(data[0].logDate)}.
            </p>
            <div className="h-52 px-1">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -12 }}>
                  <CartesianGrid stroke="var(--color-line)" strokeDasharray="2 4" vertical={false} />
                  <XAxis dataKey="logDate" tickFormatter={dayMonth} tick={{ fontSize: 12, fill: 'var(--color-mute)' }} tickLine={false} axisLine={{ stroke: 'var(--color-line)' }} minTickGap={40} />
                  <YAxis domain={['dataMin - 1', 'dataMax + 1']} tick={{ fontSize: 12, fill: 'var(--color-mute)' }} tickLine={false} axisLine={false} width={48} tickFormatter={(v) => num(v, 0)} />
                  <Tooltip contentStyle={{ borderRadius: 6, border: '1px solid var(--color-line)', fontSize: 13, background: 'var(--color-panel)', color: 'var(--color-ink)' }} labelFormatter={shortDate} formatter={(v) => [`${num(v)} kg`, 'Weight']} />
                  <Line type="monotone" dataKey="weightKg" stroke="var(--color-ink)" strokeWidth={2} dot={{ r: 2.5, fill: 'var(--color-ink)', strokeWidth: 0 }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </Async>
      <form className="flex flex-wrap items-end gap-3 border-t border-line p-4" onSubmit={(e) => { e.preventDefault(); add.mutate() }}>
        <Field label="Today's weight (kg)" className="w-44"><Input required type="number" inputMode="decimal" min="20" max="400" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} /></Field>
        <Button type="submit" disabled={add.isPending}>Save weight</Button>
        {add.isError && <div className="w-full"><Notice tone="error">{add.error.message}</Notice></div>}
      </form>
    </Panel>
  )
}

function Goals() {
  const queryClient = useQueryClient()
  const { user, signOut, setUser } = useAuth()
  const [form, setForm] = useState(null)
  const values = form || { weeklyWorkoutGoal: user?.weeklyWorkoutGoal ?? 3, weeklyStepsGoal: user?.weeklyStepsGoal ?? 70000 }
  const save = useMutation({
    mutationFn: () => api.updateProfile({ weeklyWorkoutGoal: Number(values.weeklyWorkoutGoal), weeklyStepsGoal: Number(values.weeklyStepsGoal) }),
    onSuccess: (updated) => { setUser(updated); setForm(null); queryClient.invalidateQueries() },
  })
  return (
    <Panel>
      <PanelHead title="Weekly goals" hint="A week counts toward a streak when you hit these." />
      <form className="flex flex-wrap items-end gap-3 px-4 pb-4" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
        <Field label="Workouts per week" className="w-40"><Input required type="number" min="1" max="14" value={values.weeklyWorkoutGoal} onChange={(e) => setForm({ ...values, weeklyWorkoutGoal: e.target.value })} /></Field>
        <Field label="Steps per week" className="w-40"><Input required type="number" min="1000" max="500000" step="1000" value={values.weeklyStepsGoal} onChange={(e) => setForm({ ...values, weeklyStepsGoal: e.target.value })} /></Field>
        <Button type="submit" disabled={save.isPending || !form}>Save goals</Button>
        {save.isSuccess && !form && <span className="text-sm font-semibold text-up">Saved</span>}
        {save.isError && <div className="w-full"><Notice tone="error">{save.error.message}</Notice></div>}
      </form>
      {!DEMO && (
        <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
          <span className="truncate text-sm text-mute">Signed in as {user?.email}</span>
          <Button variant="quiet" size="sm" onClick={() => { signOut(); queryClient.clear() }}>Log out</Button>
        </div>
      )}
    </Panel>
  )
}

function Appearance() {
  const mode = useColorMode()
  const setColorMode = usePrefs((s) => s.setColorMode)
  const { flags, setFlags } = usePrefs()
  return (
    <Panel>
      <PanelHead title="Appearance" hint="Dark or light. Saved on this device." />
      <div className="px-4 pb-4">
        <div role="radiogroup" aria-label="Appearance" className="inline-grid grid-cols-2 gap-1 rounded-xl bg-chalk p-1">
          {[['dark', 'Dark'], ['light', 'Light']].map(([id, label]) => (
            <button key={id} type="button" role="radio" aria-checked={mode === id} onClick={() => setColorMode(id)}
              className={`press h-10 rounded-lg px-6 font-semibold ${mode === id ? 'bg-panel text-ink shadow-sm' : 'text-mute'}`}>{label}</button>
          ))}
        </div>
        <label className="mt-4 flex items-center justify-between gap-4">
          <span>
            <span className="block font-medium">Set flag</span>
            <span className="block text-sm text-mute">"Clean good reps only." pops up when each set starts.</span>
          </span>
          <input type="checkbox" role="switch" checked={flags !== false} onChange={(e) => setFlags(e.target.checked)}
            className="h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-plate-soft transition-colors before:block before:h-5 before:w-5 before:translate-x-0.5 before:rounded-full before:bg-ink before:transition-transform checked:bg-up checked:before:translate-x-[22px] checked:before:bg-white" />
        </label>
      </div>
    </Panel>
  )
}

export default function Activity() {
  return (
    <div className="space-y-4">
      <div>
        <PageTitle>Activity</PageTitle>
        <p className="mt-2 text-mute">Sleep, steps, cardio and body weight, outside the weight room.</p>
      </div>
      <Appearance />
      <SleepPanel />
      <Steps />
      <WatchSyncPanel />
      <Cardio />
      <BodyWeight />
      <Goals />
    </div>
  )
}
