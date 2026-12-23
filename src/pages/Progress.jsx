import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  CartesianGrid, Line, LineChart, PolarAngleAxis, PolarGrid, Radar, RadarChart,
  ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { api } from '../api'
import { nextUp } from '../api/nextUp'
import { plannedRest } from '../api/muscleParts'
import { addDays, today, weekStartOf } from '../api/math'
import { dayMonth, lifted, num, sets as fmtSets, shortDate, titleCase, weight } from '../format'
import { fromKg } from '../units'
import { useUnit } from '../store'
import { changeLabel, setLabel, standing } from '../api/trend'
import { gripName, variantKey, variantLabel } from '../api/variants'
import BodyBalance from '../components/BodyBalance'
import { ROW, ROWS } from '../components/rows'
import { Async, Button, Delta, Empty, ListHead, Notice, PageTitle, Panel, PanelHead, Segmented, Select } from '../components/ui'

const TABS = [
  { value: 'volume', label: 'Volume' },
  { value: 'lifts', label: 'Lifts' },
  { value: 'balance', label: 'Balance' },
  { value: 'body', label: 'Upper/Lower' },
]
const axis = { fontSize: 12, fill: 'var(--color-mute)' }
const tooltipStyle = { borderRadius: 6, border: '1px solid var(--color-line)', fontSize: 13, boxShadow: 'none', background: 'var(--color-panel)', color: 'var(--color-ink)' }

// ------------------------------------------------------------------ volume

const PLAN = {
  INCREASE: { label: 'Add sets', tone: 'bg-up-soft text-up', path: 'M6 1.5 11 9H1z' },
  MAINTAIN: { label: 'Hold', tone: 'bg-same-soft text-same', path: 'M1.5 4.75h9v2.5h-9z' },
  DELOAD: { label: 'Deload', tone: 'bg-down-soft text-down', path: 'M6 10.5 1 3h10z' },
}

/** Mid-week: "Too much" only from sets already logged; otherwise judge the week as it will end. */
function liveAction(m, projected) {
  if (m.totalSets > m.mrv) return 'DELOAD'
  if (projected < m.mev) return 'INCREASE'
  return 'MAINTAIN'
}

/** Only a part of the muscle that needs more work, e.g. "Side delts need more direct work". */
const needsMore = (note) => (note && !/^too much/i.test(note) ? note : null)

function PlanChip({ action, live = false }) {
  const plan = live && action === 'MAINTAIN' ? { ...PLAN.MAINTAIN, label: 'On track', tone: 'bg-chalk text-ink', path: 'M4.5 9.6 1 6.1l1.2-1.2 2.3 2.3 5.3-5.4L11 3z' } : live && action === 'DELOAD' ? { ...PLAN.DELOAD, label: 'Too much' } : PLAN[action]
  return (
    <span className={`inline-flex h-6 items-center gap-1 rounded px-1.5 text-sm font-bold ${plan.tone}`}>
      <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden="true"><path d={plan.path} fill="currentColor" /></svg>
      {plan.label}
    </span>
  )
}

function VolumeBar({ muscle }) {
  const max = Math.max(muscle.mrv * 1.15, muscle.totalSets * 1.05)
  const pct = (v) => `${Math.min(100, (v / max) * 100)}%`
  return (
    <div className="relative h-3 overflow-hidden rounded-full bg-chalk" aria-hidden="true">
      <span className="absolute inset-y-0 bg-up-soft" style={{ left: pct(muscle.mev), width: `calc(${pct(muscle.mav)} - ${pct(muscle.mev)})` }} />
      <span className="absolute inset-y-0 bg-same-soft" style={{ left: pct(muscle.mav), width: `calc(${pct(muscle.mrv)} - ${pct(muscle.mav)})` }} />
      <span className="absolute inset-y-0 right-0 bg-down-soft" style={{ left: pct(muscle.mrv) }} />
      <span className="grow-x absolute inset-y-[3px] left-0 rounded-full bg-ink" style={{ width: pct(muscle.totalSets) }} />
    </div>
  )
}

function Volume() {
  useUnit()
  const thisWeek = weekStartOf(today())
  const [week, setWeek] = useState(thisWeek)
  const volume = useQuery({ queryKey: ['volume', week], queryFn: () => api.volume(week) })
  const plans = useQuery({ queryKey: ['templates'], queryFn: api.listTemplates })
  const recent = useQuery({ queryKey: ['workouts-recent'], queryFn: () => api.listWorkouts(0, 60) })
  const next = plans.data && recent.data ? nextUp({ plans: plans.data, sessions: recent.data.items, total: recent.data.total }) : null
  const rest = plannedRest(next, today())

  // The week in one card, then a card per muscle, spaced like History.
  return (
    <div className={ROWS}>
      <Panel>
        <PanelHead
          title={week === thisWeek ? 'This week' : `Week of ${dayMonth(week)}`}
          hint="Hard sets per muscle. Green band is the productive range, amber is near your limit, red is more than you can recover from."
        />
        <div className="flex items-center gap-2 px-4 pb-3">
          <Button variant="quiet" size="sm" onClick={() => setWeek(addDays(week, -7))}>Earlier week</Button>
          <Button variant="quiet" size="sm" disabled={week >= thisWeek} onClick={() => setWeek(addDays(week, 7))}>Later week</Button>
        </div>
        <Async query={volume}>
          {(data) => (
            <p className="border-t border-line px-4 py-3 text-sm text-mute">
              <span className="font-semibold text-ink">{fmtSets(data.totalSets)} sets</span> and{' '}
              <span className="font-semibold text-ink">{lifted(data.totalVolumeKg)}</span> so far.{' '}
              {data.complete ? 'Targets below are for the week after.' : 'Includes what your plan still has this week.'}
            </p>
          )}
        </Async>
      </Panel>
      {volume.data && (
        <ul className={ROWS}>
          {volume.data.muscles.map((m) => {
            const live = week === thisWeek && !volume.data.complete
            const planned = live ? rest[m.muscleGroup] : null
            const projected = m.totalSets + (planned?.sets || 0)
            const action = live ? liveAction(m, projected) : m.recommendation
            return (
              <li key={m.muscleGroup} className={`px-4 py-3 ${ROW}`}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold">{titleCase(m.muscleGroup)}</span>
                  <span className="flex items-center gap-2">
                    <span className="num text-xl leading-none font-bold">{fmtSets(m.totalSets)}</span>
                    <span className="text-sm text-mute">sets</span>
                    <PlanChip action={action} live={live} />
                  </span>
                </div>
                <div className="mt-2"><VolumeBar muscle={m} /></div>
                <p className="num mt-2 text-sm text-mute">
                  {live
                    ? <>{planned ? `${planned.days.join(', ')} +${fmtSets(planned.sets)} planned · last week` : 'Last week'} {fmtSets(m.previousWeekSets)}</>
                    : <>Next week <span className="font-semibold text-ink">{m.suggestedSets}</span> · last week {fmtSets(m.previousWeekSets)}</>}
                </p>
                {needsMore(m.note) && <p className="mt-0.5 text-sm text-ink/80">{needsMore(m.note)}</p>}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

// ------------------------------------------------------------------- lifts

function FormTrend({ points }) {
  if (!points.some((p) => p.formPct != null && p.formPct < 100)) {
    return <p className="px-4 pt-2 text-sm text-mute">Form: every logged rep on this lift was clean.</p>
  }
  return (
    <div className="mt-3 border-t border-line pt-3">
      <p className="px-4 text-sm text-mute">
        <span className="font-semibold text-ink">Form score.</span> Share of reps done clean. Under 80% means the weight is ahead of your form.
      </p>
      <div className="h-32 px-1">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
            <CartesianGrid stroke="var(--color-line)" strokeDasharray="2 4" vertical={false} />
            <XAxis dataKey="sessionDate" tickFormatter={dayMonth} tick={axis} tickLine={false} axisLine={{ stroke: 'var(--color-line)' }} minTickGap={32} />
            <YAxis domain={[0, 100]} ticks={[0, 50, 80, 100]} tick={axis} tickLine={false} axisLine={false} width={48} tickFormatter={(v) => `${v}%`} />
            <Tooltip contentStyle={tooltipStyle} labelFormatter={shortDate} formatter={(value) => [`${num(value, 0)}% of reps clean`, 'Form']} />
            <ReferenceLine y={80} stroke="var(--color-same)" strokeDasharray="4 3" />
            <Line type="monotone" dataKey="formPct" stroke="var(--color-same)" strokeWidth={2}
              dot={{ r: 2.5, fill: 'var(--color-same)', strokeWidth: 0 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

/** Ways this lift was done, newest first; more than one shows a second picker. */
function waysOf(points) {
  const ways = [...new Map([...points].reverse().map((p) => [variantKey(p), p])).values()]
  const gripped = ways.some((w) => gripName(w.grip))
  return ways.map((w) => ({ key: variantKey(w), label: variantLabel(w) || (gripped ? 'No grip saved' : 'Both sides') }))
}

function Lifts() {
  const unit = useUnit()
  const [params, setParams] = useSearchParams()
  const lifts = useQuery({ queryKey: ['lifts'], queryFn: api.lifts })
  const prs = useQuery({ queryKey: ['prs'], queryFn: api.prs })
  const selected = params.get('exercise') || lifts.data?.[0]?.exerciseId
  const history = useQuery({ queryKey: ['history', selected], queryFn: () => api.exerciseHistory(selected), enabled: !!selected })
  const pick = (id) => setParams({ tab: 'lifts', exercise: id }, { replace: true })
  const lift = lifts.data?.find((l) => l.exerciseId === selected)
  const [way, setWay] = useState({})
  const ways = history.data ? waysOf(history.data) : []
  const shown = ways.some((w) => w.key === way[selected]) ? way[selected] : variantKey(lift)
  const latest = history.data?.findLast((p) => variantKey(p) === shown)
  const sessions = (history.data || []).filter((p) => variantKey(p) === shown)

  return (
    <div className={ROWS}>
      <Panel className="pb-4">
        <PanelHead title="Top set" hint="Green: new best. Yellow: none for longer than usual. Red: down two sessions in a row." />
        <Async query={lifts} empty={<Empty title="No lifts yet">Log a workout to start a curve.</Empty>}>
          {(data) => (
            <>
              <div className="flex flex-wrap items-center gap-3 px-4 pb-3">
                <Select title="Exercise" value={selected} onChange={(e) => pick(e.target.value)} className="!w-auto max-w-full">
                  {data.map((l) => <option key={l.exerciseId} value={l.exerciseId}>{l.exerciseName}</option>)}
                </Select>
                {ways.length > 1 && (
                  <Select title={ways.some((w) => /^(Bar|MAG)/.test(w.label)) ? 'Grip' : 'Sides'} value={shown} onChange={(e) => setWay({ ...way, [selected]: e.target.value })} className="!w-auto max-w-full">
                    {ways.map((w) => <option key={w.key} value={w.key}>{w.label}</option>)}
                  </Select>
                )}
                {lift && <Delta direction={(latest || lift).deltaDirection} text={standing(latest || lift)} />}
              </div>
              {lift?.formWarning && <div className="px-4 pb-3"><Notice tone="warn">{lift.formWarning.replace(/[\d.,]+ kg/, () => weight(lift.suggestedWeightKg))}</Notice></div>}
              <Async query={history}>
                {(all) => {
                  const points = all.filter((p) => variantKey(p) === shown)
                  const bodyweight = !points.some((p) => p.bestWeightKg > 0)
                  const chart = points.map((p) => ({ ...p, value: bodyweight ? p.bestReps : fromKg(p.bestWeightKg) }))
                  return (
                  <>
                    <div className="h-64 px-1">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={chart} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
                          <CartesianGrid stroke="var(--color-line)" strokeDasharray="2 4" vertical={false} />
                          <XAxis dataKey="sessionDate" tickFormatter={dayMonth} tick={axis} tickLine={false} axisLine={{ stroke: 'var(--color-line)' }} minTickGap={32} />
                          <YAxis domain={['auto', 'auto']} tick={axis} tickLine={false} axisLine={false} width={48}
                            label={{ value: bodyweight ? 'reps' : unit, angle: -90, position: 'insideLeft', offset: 18, style: axis }} />
                          <Tooltip contentStyle={tooltipStyle} labelFormatter={shortDate} formatter={(_value, _name, item) => [setLabel(item.payload), 'Top set']} />
                          <Line type="monotone" dataKey="value" stroke="var(--color-plate)" strokeWidth={2.5}
                            dot={{ r: 3, fill: 'var(--color-plate)', strokeWidth: 0 }} activeDot={{ r: 5 }} isAnimationActive={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                    <FormTrend points={points} />
                  </>
                  )
                }}
              </Async>
            </>
          )}
        </Async>
      </Panel>

      {sessions.length > 0 && (
        <ul className={ROWS}>
          {sessions.map((p, i) => ({ p, before: sessions[i - 1] })).reverse().slice(0, 6).map(({ p, before }) => (
            <li key={p.sessionDate + p.bestOneRm} className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-3 ${ROW}`}>
              <span className="text-sm text-mute">{shortDate(p.sessionDate)}</span>
              <span className="flex items-center gap-3">
                <span className="num font-bold">
                  {setLabel(p)}
                  {p.formPct != null && p.formPct < 100 && <span className="ml-1 text-sm font-medium text-same">form {Math.round(p.formPct)}%</span>}
                </span>
                {before ? <Delta direction={p.deltaDirection} text={changeLabel(p, before).replace('Same as last time', 'Same')} /> : <Delta direction="NEW" />}
              </span>
            </li>
          ))}
        </ul>
      )}

      <ListHead title="Personal records" hint="Your best set ever on every lift." />
      <Async query={prs} empty={<Panel><Empty title="No records yet" /></Panel>}>
        {(data) => (
          <ul className={ROWS}>
            {data.map((pr) => (
              <li key={pr.exerciseId} className={`flex items-center justify-between gap-3 px-4 py-3 ${ROW}`}>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{pr.exerciseName}</span>
                  <span className="block text-sm text-mute">{shortDate(pr.sessionDate)}{variantLabel(pr) && `, ${variantLabel(pr)}`}</span>
                </span>
                <span className="num text-xl font-bold">{setLabel(pr)}</span>
              </li>
            ))}
          </ul>
        )}
      </Async>
    </div>
  )
}

// ----------------------------------------------------------------- balance

function Balance() {
  const balance = useQuery({ queryKey: ['balance'], queryFn: api.balance })
  return (
    <Async query={balance}>
      {(data) => {
        const chart = data.muscles.map((m) => ({ muscle: titleCase(m.muscleGroup), sets: m.sets }))
        const ratio = data.pushPullRatio
        const verdict = ratio == null ? 'Log some pulling work to see your push to pull ratio.'
          : ratio > 1.3 ? 'Push heavy. Add rows or pulldowns to even it out.'
          : ratio < 0.77 ? 'Pull heavy. Add some pressing to even it out.'
          : 'Push and pull are well matched.'
        return (
          <div className={ROWS}>
            <Panel>
              <PanelHead title="Muscle balance" hint="Sets per muscle over the last 4 weeks." />
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={chart} outerRadius="72%">
                    <PolarGrid stroke="var(--color-line)" />
                    <PolarAngleAxis dataKey="muscle" tick={{ fontSize: 12, fill: 'var(--color-ink)' }} />
                    <Radar dataKey="sets" stroke="var(--color-plate)" strokeWidth={2} fill="var(--color-plate)" fillOpacity={0.18} isAnimationActive={false} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${fmtSets(value)} sets`, 'Last 4 weeks']} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[['Push', data.pushSets], ['Pull', data.pullSets], ['Legs', data.legSets], ['Core', data.coreSets]].map(([label, value]) => (
                <div key={label} className={`px-4 py-3 ${ROW}`}>
                  <p className="text-sm text-mute">{label}</p>
                  <p className="num text-3xl font-bold">{fmtSets(value)}</p>
                </div>
              ))}
            </div>
            <p className={`px-4 py-3 text-sm text-mute ${ROW}`}>
              {ratio != null && <span className="font-semibold text-ink">Push to pull {num(ratio, 2)} : 1. </span>}{verdict}
            </p>
          </div>
        )
      }}
    </Async>
  )
}

export default function Progress() {
  const [params, setParams] = useSearchParams()
  const tab = useMemo(() => (TABS.some((t) => t.value === params.get('tab')) ? params.get('tab') : 'volume'), [params])
  return (
    <div className="space-y-4">
      <div>
        <PageTitle>Progress</PageTitle>
        <p className="mt-2 text-mute">What to do next week, and whether it is working.</p>
      </div>
      <Segmented label="Progress views" value={tab} options={TABS} onChange={(value) => setParams({ tab: value }, { replace: true })} />
      {tab === 'volume' && <Volume />}
      {tab === 'lifts' && <Lifts />}
      {tab === 'balance' && <Balance />}
      {tab === 'body' && <BodyBalance />}
    </div>
  )
}
