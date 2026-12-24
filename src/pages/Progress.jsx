import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer, Tooltip } from 'recharts'
import { api } from '../api'
import { groupLifts } from '../api/liftProgress'
import { nextUp } from '../api/nextUp'
import { plannedRest } from '../api/muscleParts'
import { addDays, today, weekStartOf } from '../api/math'
import { dayMonth, lifted, num, sets as fmtSets, titleCase } from '../format'
import { useUnit } from '../store'
import { setLabel } from '../api/trend'
import { variantLabel } from '../api/variants'
import BodyBalance from '../components/BodyBalance'
import { Spark } from '../components/LiftGraph'
import { ROW, ROWS } from '../components/rows'
import { Async, Button, Empty, PageTitle, Panel, PanelHead } from '../components/ui'
import History from './History'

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

const TONE = { up: 'text-up', same: 'text-same', down: 'text-down' }
const GROUPS = [['down', 'Down'], ['same', 'Held'], ['up', 'Up'], ['new', 'Logged once'], ['stale', 'Not done in 6 weeks']]

function LiftRow({ lift, sessions, trend, stale }) {
  const now = sessions.at(-1), grip = variantLabel(lift)
  return (
    <Link to={`/progress/lift/${lift.exerciseId}`} className="press flex min-h-16 items-center gap-2.5 px-4 py-3">
      <span className="min-w-0 flex-1">
        <span className="block leading-5 font-semibold">{lift.exerciseName}</span>
        <span className="num mt-0.5 block text-sm text-mute">{setLabel({ bestWeightKg: now.kg, bestReps: now.reps })}{grip && `, ${grip}`}</span>
      </span>
      {sessions.length > 1 && !stale && <Spark sessions={sessions} dir={trend.dir} />}
      {(stale || trend.dir !== 'new') && <span className={`num min-w-[58px] shrink-0 text-right text-[15px] font-bold ${stale ? 'text-mute' : TONE[trend.dir]}`}>{stale ? dayMonth(lift.sessionDate) : trend.text}</span>}
    </Link>
  )
}

function Lifts() {
  useUnit()
  const lifts = useQuery({ queryKey: ['lifts'], queryFn: api.lifts })
  return (
    <Async query={lifts} empty={<Panel><Empty title="No lifts yet">Log a workout and every lift shows up here.</Empty></Panel>}>
      {(data) => {
        const groups = groupLifts(data, today())
        return (
          <div className="space-y-5">
            {GROUPS.filter(([key]) => groups[key].length > 0).map(([key, title]) => (
              <section key={key} aria-label={title}>
                <h2 className="mb-2 flex items-baseline justify-between text-xl leading-6 font-bold">{title}<span className="num text-base font-semibold text-mute">{groups[key].length}</span></h2>
                <div className="divide-y divide-line overflow-hidden rounded-[22px] bg-panel">
                  {groups[key].map((row) => <LiftRow key={row.lift.exerciseId} {...row} stale={key === 'stale'} />)}
                </div>
              </section>
            ))}
          </div>
        )
      }}
    </Async>
  )
}

// ----------------------------------------------------------------- muscles

function Balance() {
  const balance = useQuery({ queryKey: ['balance'], queryFn: api.balance })
  return (
    <Panel>
      <PanelHead title="Muscle balance" hint="Sets per muscle over the last 4 weeks." />
      <Async query={balance}>
        {(data) => {
          const chart = data.muscles.map((m) => ({ muscle: titleCase(m.muscleGroup), sets: m.sets }))
          const ratio = data.pushPullRatio
          const verdict = ratio == null ? 'Log some pulling work to see your push to pull ratio.'
            : ratio > 1.3 ? 'Push heavy. Add rows or pulldowns to even it out.'
            : ratio < 0.77 ? 'Pull heavy. Add some pressing to even it out.'
            : 'Well matched.'
          return (
            <>
              <div className="-mt-3 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={chart} outerRadius="70%">
                    <PolarGrid stroke="var(--color-line)" />
                    <PolarAngleAxis dataKey="muscle" tick={{ fontSize: 12, fill: 'var(--color-ink)' }} />
                    <Radar dataKey="sets" stroke="var(--color-plate)" strokeWidth={2} fill="var(--color-plate)" fillOpacity={0.18} isAnimationActive={false} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${fmtSets(value)} sets`, 'Last 4 weeks']} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
              <p className="px-4 pb-4 text-sm text-mute">
                {ratio != null && <span className="font-semibold text-ink">Push to pull {num(ratio, 2)} : 1. </span>}{verdict}
              </p>
            </>
          )
        }}
      </Async>
    </Panel>
  )
}

const Muscles = () => <div className={ROWS}><Balance /><BodyBalance /><Volume /></div>

// ------------------------------------------------------------------- page

const TABS = [['lifts', 'Lifts'], ['muscles', 'Muscles'], ['history', 'History']]
const OLD_TABS = { volume: 'muscles', balance: 'muscles', body: 'muscles' } // links from before the tabs were merged

export default function Progress() {
  const [params, setParams] = useSearchParams()
  const asked = OLD_TABS[params.get('tab')] || params.get('tab')
  const at = Math.max(0, TABS.findIndex(([id]) => id === asked)), tab = TABS[at][0]
  if (params.get('exercise')) return <Navigate to={`/progress/lift/${params.get('exercise')}`} replace />
  return (
    <div className="space-y-4">
      <PageTitle>Progress</PageTitle>
      <div role="tablist" aria-label="Progress views" className="relative grid h-14 grid-cols-3 rounded-2xl bg-panel p-1">
        <span aria-hidden="true" className="absolute inset-y-1 left-1 w-[calc((100%-8px)/3)] rounded-xl bg-solid transition-transform duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none" style={{ transform: `translateX(${at * 100}%)` }} />
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setParams({ tab: id }, { replace: true })}
            className={`press relative z-10 font-semibold ${tab === id ? 'text-on-solid' : 'text-mute'}`}>{label}</button>
        ))}
      </div>
      {tab === 'lifts' && <Lifts />}
      {tab === 'muscles' && <Muscles />}
      {tab === 'history' && <History />}
    </div>
  )
}
