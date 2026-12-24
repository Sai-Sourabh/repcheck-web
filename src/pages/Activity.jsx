import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../api'
import { parseIso, today } from '../api/math'
import { BIG_THREE, liftFor, missingLifts, pickLift, recentPoints, setLabel } from '../api/trend'
import { dayMonth, num, shortDate, weight as weightText } from '../format'
import { fromKg } from '../units'
import { useWatch } from '../lib/useWatch'
import { usePrefs, useUnit } from '../store'
import PickSheet from '../components/PickSheet'
import { ROWS, ROW_INSIDE } from '../components/rows'
import WeightInput from '../components/WeightInput'
import { SleepPanel } from './Sleep'
import StepBuddy from '../components/StepBuddy'
import { Async, Button, DateInput, CountUp, Empty, Field, Input, Notice, PageTitle, Panel, PanelHead } from '../components/ui'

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
        <Field label="Day"><DateInput title="Day" max={today()} value={date} onChange={setDate} /></Field>
        <Button type="submit" disabled={add.isPending}>Add steps</Button>
        {add.isError && <div className="w-full"><Notice tone="error">{add.error.message}</Notice></div>}
      </form>
    </Panel>
  )
}

function BodyWeight() {
  const unit = useUnit()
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
              <span className="num text-4xl font-bold text-ink">{num(fromKg(data.at(-1).weightKg))}</span> {unit} now,{' '}
              {num(Math.abs(fromKg(data.at(-1).weightKg) - fromKg(data[0].weightKg)))} {unit} {data.at(-1).weightKg >= data[0].weightKg ? 'up' : 'down'} since {dayMonth(data[0].logDate)}.
            </p>
            <div className="h-52 px-1">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.map((d) => ({ ...d, shown: fromKg(d.weightKg) }))} margin={{ top: 8, right: 16, bottom: 0, left: -12 }}>
                  <CartesianGrid stroke="var(--color-line)" strokeDasharray="2 4" vertical={false} />
                  <XAxis dataKey="logDate" tickFormatter={dayMonth} tick={{ fontSize: 12, fill: 'var(--color-mute)' }} tickLine={false} axisLine={{ stroke: 'var(--color-line)' }} minTickGap={40} />
                  <YAxis domain={['dataMin - 1', 'dataMax + 1']} tick={{ fontSize: 12, fill: 'var(--color-mute)' }} tickLine={false} axisLine={false} width={48} tickFormatter={(v) => num(v, 0)} />
                  <Tooltip contentStyle={{ borderRadius: 6, border: '1px solid var(--color-line)', fontSize: 13, background: 'var(--color-panel)', color: 'var(--color-ink)' }} labelFormatter={shortDate} formatter={(_v, _n, item) => [weightText(item.payload.weightKg), 'Weight']} />
                  <Line type="monotone" dataKey="shown" stroke="var(--color-ink)" strokeWidth={2} dot={{ r: 2.5, fill: 'var(--color-ink)', strokeWidth: 0 }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </Async>
      <form className="flex flex-wrap items-end gap-3 border-t border-line p-4" onSubmit={(e) => { e.preventDefault(); add.mutate() }}>
        <Field label={`Today's weight (${unit})`} className="w-44"><WeightInput required min={unit === 'kg' ? 20 : 45} max={unit === 'kg' ? 400 : 880} step="0.1" value={weight} onChange={setWeight} /></Field>
        <Button type="submit" disabled={add.isPending}>Save weight</Button>
        {add.isError && <div className="w-full"><Notice tone="error">{add.error.message}</Notice></div>}
      </form>
    </Panel>
  )
}

/** The three lifts on Today, and the place to change them. */
function BigThree() {
  useUnit() // redraws the weights when kg or lbs changes
  const { bigThree, setBigThree } = usePrefs()
  const lifts = useQuery({ queryKey: ['lifts'], queryFn: api.lifts })
  const [open, setOpen] = useState(null)
  return (
    <Panel>
      <PanelHead title="Your big three" hint={!lifts.data || !missingLifts(lifts.data, bigThree).length ? 'The lifts on Today. Tap one to change it.' : 'They show on Today once all three are logged.'} />
      <Async query={lifts}>
        {(data) => (
          <>
            <div className={`px-3 pb-3 ${ROWS}`}>
              {BIG_THREE.map((group) => {
                const chosen = bigThree?.[group.key], lift = liftFor(data, group, chosen)
                return (
                  <button key={group.key} type="button" disabled={!data.length} onClick={() => setOpen(group)} className={`press flex min-h-14 w-full items-center justify-between gap-3 py-2 pr-2.5 pl-3.5 text-left ${ROW_INSIDE}`}>
                    <span className="min-w-0 font-medium">{chosen && lift ? lift.exerciseName : group.title}</span>
                    <span className="num flex shrink-0 items-center gap-1.5 text-mute">{lift ? setLabel(recentPoints(lift).at(-1)) : 'Not logged yet'}
                      {data.length > 0 && <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>}
                    </span>
                  </button>
                )
              })}
            </div>
            {open && (
              <PickSheet title={`Lift ${BIG_THREE.indexOf(open) + 1}`} value={bigThree?.[open.key]} onPick={(id) => setBigThree(open.key, id)} onClose={() => setOpen(null)}
                options={[{ value: '', label: `${open.title} (${pickLift(data, open) ? 'default' : 'not logged yet'})` },
                  ...[...data].sort((a, b) => a.exerciseName.localeCompare(b.exerciseName)).map((l) => ({ value: l.exerciseId, label: l.exerciseName }))]} />
            )}
          </>
        )}
      </Async>
    </Panel>
  )
}

export default function Activity() {
  const watch = useWatch()
  return (
    <div className="space-y-4">
      <div>
        <PageTitle>Activity</PageTitle>
        <p className="mt-2 text-mute">Your big three, sleep, steps and body weight.</p>
      </div>
      {/* Without a watch there is little else here, so it goes first. */}
      {!watch && <BigThree />}
      <SleepPanel />
      <Steps />
      <BodyWeight />
      {watch && <BigThree />}
    </div>
  )
}
