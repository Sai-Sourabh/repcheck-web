import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLegWeek } from '../lib/useLegWeek'
import { legNudge } from '../api/legBalance'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api'
import { ago, num, shortDate } from '../format'
import { today as todayIso } from '../api/math'
import { useAuth, useDraft, usePrefs, useUnit } from '../store'
import Heatmap from '../components/Heatmap'
import Barbell from '../components/Barbell'
import { ROW, ROWS, ROW_INSIDE } from '../components/rows'
import AreaTrend from '../components/AreaTrend'
import SpringSheet from '../components/SpringSheet'
import StepsGoalSheet from '../components/StepsGoalSheet'
import StepBuddy, { buddyMood, SleepBuddy } from '../components/StepBuddy'
import { Async, Button, PageTitle, Panel, Select } from '../components/ui'
import { BIG_THREE, changeLabel, pickLift, setLabel, standing, trendValues } from '../api/trend'
import { variantKey } from '../api/variants'
import { nextUp, weekLine } from '../api/nextUp'
import { BAND, hoursMinutes } from '../api/sleep'
import { useStartFromDay } from '../api/startDay'
import { useReadyForGym } from '../lib/lastSets'
import { useBuilder } from '../lib/useBuilder'
import { useWatch } from '../lib/useWatch'

const TONE = { UP: 'text-up', DOWN: 'text-down', HOLD: 'text-same' }
const ARROW = { UP: '▲ ', DOWN: '▼ ', HOLD: '■ ' }
const chev = (
  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-hint" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
)
const todayLong = () => new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

function SectionTitle({ children }) {
  return <h2 className="mt-8 mb-3 text-[22px] font-bold">{children}</h2>
}

// ------------------------------------------------------------ up next

const PILL = 'press rounded-full bg-plate-soft py-2 font-semibold whitespace-nowrap text-mute hover:text-ink'

function UpNext({ next, builder }) {
  const navigate = useNavigate()
  const draftActive = useDraft((s) => s.active)
  const { startFromDay, busy } = useStartFromDay()
  const { plan, day, mode, status, when, missed, last } = next
  const both = builder && !draftActive
  const label = status === 'rest' ? 'Rest day' : status === 'done' ? 'Done for today' : 'Up next'
  let why = null
  if (mode === 'calendar' && missed.length && status === 'today') why = `Missed this week: ${missed.join(', ')}. Your ${plan.days.length}-day plan sticks to the calendar.`
  else if (mode === 'order' && last && status === 'today') why = `Last workout: ${last.name}, ${ago(last.sessionDate).toLowerCase()}. Your plan picks up where you left off.`
  const go = async () => { await startFromDay(plan, day); navigate('/log') }
  const startLabel = draftActive ? 'Resume workout' : `Start ${day.name}`
  return (
    <Panel className="mt-5 flex flex-col items-center p-6 text-center">
      <p className="text-[13px] font-semibold text-mute">{label}{status !== 'today' && ` · ${when}`}</p>
      <p className="mt-0.5 text-[28px] leading-tight font-bold tracking-tight">{day.name}</p>
      {draftActive
        ? <Link to="/log" aria-label={startLabel} className="start-ring press mt-6 grid h-44 w-44 place-items-center rounded-full bg-ink text-[30px] font-bold tracking-tight text-chalk">Resume</Link>
        : (
          <button type="button" aria-label={startLabel} onClick={go} disabled={busy !== null || day.exercises.length === 0}
            className="start-ring press mt-6 grid h-44 w-44 place-items-center rounded-full bg-ink text-[34px] font-bold tracking-tight text-chalk disabled:opacity-50">
            {busy ? 'Starting…' : 'Start'}
          </button>
        )}
      {why && <p className="mt-5 text-sm text-mute">{why}</p>}
      <div className="mt-[21px] flex flex-wrap justify-center gap-2">
        <Link to="/log" className={`${PILL} ${both ? 'px-3 text-[13px]' : 'px-4 text-sm'}`}>Pick another workout</Link>
        {both && <Link to="/build" className={`${PILL} px-3 text-[13px]`}>Build a workout</Link>}
      </div>
    </Panel>
  )
}

/** Nobody without a plan is left with nothing to press: Start picks the exercises from the muscles they choose. */
function NoPlan({ builder, first }) {
  const draftActive = useDraft((s) => s.active)
  const pick = builder && !draftActive
  return (
    <Panel className="mt-5 flex flex-col items-center p-6 text-center">
      <p className="text-[28px] leading-tight font-bold tracking-tight">{first ? 'Your first workout' : 'Your next workout'}</p>
      {pick && <p className="mt-1.5 max-w-[260px] text-mute">Pick the muscles. The exercises are chosen for you.</p>}
      <Link to={pick ? '/build' : '/log'} aria-label={draftActive ? 'Resume workout' : 'Start a workout'}
        className={`start-ring press mt-6 grid h-44 w-44 place-items-center rounded-full bg-ink font-bold tracking-tight text-chalk ${draftActive ? 'text-[30px]' : 'text-[34px]'}`}>{draftActive ? 'Resume' : 'Start'}</Link>
      <div className="mt-[21px] flex flex-wrap justify-center gap-2">
        <Link to="/plans" className={`${PILL} px-4 text-sm`}>Make your plan</Link>
        {pick && <Link to="/log" className={`${PILL} px-4 text-sm`}>Empty workout</Link>}
      </div>
    </Panel>
  )
}

// ------------------------------------------------------------ big three

/** Only sessions done the way the card shows (same grip, both sides or one). */
function useLiftHistory(lift) {
  return useQuery({
    queryKey: ['history', lift?.exerciseId], queryFn: () => api.exerciseHistory(lift.exerciseId), enabled: !!lift,
    select: (points) => points.filter((p) => variantKey(p) === variantKey(lift)),
  })
}

function LiftCard({ group, lift, onOpen }) {
  const history = useLiftHistory(lift)
  if (!lift) {
    return (
      <div className="flex snap-start flex-col rounded-[22px] bg-panel p-[18px]">
        <span className="text-[15px] font-semibold text-mute">{group.title}</span>
        <span className="mt-1 text-mute">Not logged yet.</span>
        <Link to="/log" className="mt-auto pt-6 text-sm font-semibold underline underline-offset-2">Log it</Link>
      </div>
    )
  }
  const points = (history.data || []).slice(-10)
  const latest = points.at(-1), previous = points.at(-2)
  const dir = latest?.deltaDirection
  return (
    <button type="button" onClick={onOpen} className="press flex snap-start flex-col rounded-[22px] bg-panel p-[18px] pb-3 text-left">
      <span className="text-[15px] font-semibold text-mute">{group.title}</span>
      {latest ? (
        <>
          <span className="num mt-0.5 text-[30px] leading-tight font-bold">{setLabel(latest)}</span>
          <span className={`text-sm font-semibold ${TONE[dir] || 'text-mute'}`}>
            {ARROW[dir]}{dir === 'HOLD' ? standing(latest) : changeLabel(latest, previous)}
          </span>
          <AreaTrend values={trendValues(points)} direction={dir} className="mt-3 h-16" />
        </>
      ) : <span className="mt-2 text-mute">Loading…</span>}
    </button>
  )
}

function LiftSheet({ group, lift, onClose }) {
  const history = useLiftHistory(lift)
  const points = (history.data || []).slice(-12)
  const latest = points.at(-1), previous = points.at(-2)
  const dir = latest?.deltaDirection
  const rows = [...points].reverse().map((p, i, all) => ({ p, prev: all[i + 1] })).slice(0, 5)
  return (
    <SpringSheet open onClose={onClose} label={group.title}>
      <p className="font-semibold text-mute">{group.title}{!lift.exerciseName.toLowerCase().includes(group.title.toLowerCase()) && ` · ${lift.exerciseName}`}</p>
      {latest && (
        <>
          <p className="num mt-0.5 text-[44px] leading-[1.05] font-bold">{setLabel(latest)}</p>
          <p className={`mt-1 font-semibold ${TONE[dir] || 'text-mute'}`}>{ARROW[dir]}{standing(latest) || changeLabel(latest, previous)}</p>
          <AreaTrend values={trendValues(points)} direction={dir} className="mt-5 mb-4 h-28" />
          <ul className={ROWS}>
            {rows.map(({ p, prev }) => (
              <li key={p.sessionDate + p.bestReps} className={`grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 px-4 py-3 ${ROW_INSIDE}`}>
                <span>{shortDate(p.sessionDate)}</span>
                <span className="num text-mute">{setLabel(p)}</span>
                <span className={`text-sm font-semibold ${prev ? TONE[p.deltaDirection] || 'text-mute' : 'text-mute'}`}>
                  {prev ? changeLabel(p, prev).replace('Same as last time', 'Same') : 'First'}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <Link to={`/progress?tab=lifts&exercise=${lift.exerciseId}`} onClick={onClose} className="mt-4 block text-center font-semibold">See full progress</Link>
    </SpringSheet>
  )
}

/** The lift shown in a big-three slot: your pick if you made one, else the default match. */
function liftFor(data, group, chosen) {
  const picked = chosen && data.find((l) => l.exerciseId === chosen)
  return picked || pickLift(data, group)
}

function BigThreeEditor({ lifts, onClose }) {
  const { bigThree, setBigThree } = usePrefs()
  const sorted = [...lifts].sort((a, b) => a.exerciseName.localeCompare(b.exerciseName))
  return (
    <SpringSheet open onClose={onClose} label="Your big three">
      <p className="text-xl font-bold">Your big three</p>
      <p className="mt-1 text-sm text-mute">Pick the three lifts you want on Today. Any lift you have logged works.</p>
      <div className="mt-4 grid gap-4">
        {BIG_THREE.map((group, i) => (
          <label key={group.key} className="grid gap-1.5">
            <span className="text-sm font-semibold text-mute">Lift {i + 1}</span>
            <Select title={group.title} value={bigThree?.[group.key] || ''} onChange={(e) => setBigThree(group.key, e.target.value)}>
              <option value="">{group.title} (default)</option>
              {sorted.map((l) => <option key={l.exerciseId} value={l.exerciseId}>{l.exerciseName}</option>)}
            </Select>
          </label>
        ))}
      </div>
      <Button size="lg" className="mt-5 w-full" onClick={onClose}>Done</Button>
    </SpringSheet>
  )
}

// ------------------------------------------------------------ this week

function Row({ to, label, value }) {
  return (
    <Link to={to} className={`press grid grid-cols-[minmax(0,1fr)_auto_14px] items-center gap-3 px-[18px] py-[15px] hover:bg-plate-soft/60 ${ROW}`}>
      <span className="font-medium">{label}</span>
      <span className="num text-mute">{value}</span>
      {chev}
    </Link>
  )
}

function ThisWeek({ next, streaks, watch }) {
  const workout = streaks?.workout
  // With a plan, the week is the plan's days; without one, the streak goal.
  const week = next?.week || (workout && { done: workout.weekProgress, target: workout.weekGoal, left: Math.max(0, workout.weekGoal - workout.weekProgress) })
  return (
    <>
      {week && (
        <Panel className="p-5">
          <p className="num text-[44px] leading-none font-bold">{Math.min(week.done, week.target)}<span className="ml-1.5 text-lg font-semibold tracking-normal text-mute">of {week.target} workouts</span></p>
          <p className="mt-1.5 text-mute">{next ? weekLine(week) : week.left === 0 ? 'Week done.' : `${week.left} more to keep your streak.`}</p>
          <div className="-mx-1 mt-4"><Barbell done={week.done} goal={week.target} /></div>
        </Panel>
      )}
      {streaks && (
        <div className={`mt-2 ${ROWS}`}>
          <Row to="/activity" label="Workout streak" value={`${workout.currentStreak} ${workout.currentStreak === 1 ? 'week' : 'weeks'}`} />
          {watch && <Row to="/activity" label="Steps streak" value={`${streaks.steps.currentStreak} ${streaks.steps.currentStreak === 1 ? 'week' : 'weeks'}`} />}
        </div>
      )}
    </>
  )
}

// ------------------------------------------------------------ steps

const BUDDY_LINE = {
  slouching: 'Under 3k so far. Time for a walk?',
  walking: 'On your way. Keep moving.',
  sitting: 'Goal hit. Put your feet up.',
}

function StepsToday() {
  const week = useQuery({ queryKey: ['steps-week'], queryFn: () => api.stepsWeek() })
  const [editing, setEditing] = useState(false)
  if (!week.data) return null
  const goal = Math.round(week.data.goal / 7 / 100) * 100
  const steps = week.data.days.find((d) => d.date === todayIso())?.steps || 0
  const pct = Math.min(1, steps / goal)
  const mood = buddyMood(steps, goal)
  return (
    <>
    <Link to="/activity" className="press mt-2 flex items-center gap-4 rounded-[22px] bg-panel p-5">
      <StepBuddy steps={steps} goal={goal} />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold text-mute">Steps today</p>
        <p className="num text-[34px] leading-tight font-bold">
          {num(steps, 0)}
          <button
            type="button"
            aria-label={`Daily goal ${num(goal, 0)} steps. Change`}
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setEditing(true) }}
            className="press ml-1.5 inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-0.5 align-[5px] text-base font-semibold tracking-normal text-mute hover:text-ink"
          >
            of {num(goal / 1000, 1)}k
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M14 6l4 4" /></svg>
          </button>
        </p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-plate-soft">
          <div className={`h-full rounded-full ${mood === 'sitting' ? 'bg-up' : mood === 'walking' ? 'bg-same' : 'bg-down'}`} style={{ width: `${Math.max(3, pct * 100)}%`, transition: 'width 900ms cubic-bezier(.2,.8,.2,1)' }} />
        </div>
        <p className="mt-2 text-sm text-mute">{mood === 'sitting' ? BUDDY_LINE.sitting : `${num(goal - steps, 0)} to go. ${BUDDY_LINE[mood]}`}</p>
      </div>
    </Link>
    {editing && <StepsGoalSheet goal={goal} onClose={() => setEditing(false)} />}
    </>
  )
}

// ------------------------------------------------------------ sleep

const clockTime = (iso) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

function SleepCard() {
  const sleep = useQuery({ queryKey: ['sleep', 'recent'], queryFn: () => api.sleep(60) })
  const nights = (sleep.data || []).filter((n) => n.band)
  if (sleep.isPending) return null
  if (!nights.length) {
    return (
      <Panel className="p-5">
        <p className="text-mute">No sleep yet. Connect your watch on the Activity page and nights show up here.</p>
        <Link to="/activity" className="mt-3 inline-block font-semibold underline underline-offset-2">Connect your watch</Link>
      </Panel>
    )
  }
  const last = nights.at(-1)
  const band = BAND[last.band]
  const recent = nights.slice(-14)
  const tallest = Math.max(600, ...recent.map((n) => n.asleepMinutes))
  return (
    <Link to="/activity" className="press block rounded-[22px] bg-panel p-5">
      <div className="flex items-center gap-3">
        <SleepBuddy className="-my-2 -ml-2 h-20 w-24" />
        <span className={`num text-[52px] leading-none font-bold ${band.text}`}>{last.score}</span>
        <span>
          <span className={`block font-semibold ${band.text}`}>{band.label}</span>
          <span className="block text-sm text-mute">{shortDate(last.date)}</span>
        </span>
      </div>
      <p className="mt-3 text-sm text-mute">
        <span className="font-semibold text-ink">{hoursMinutes(last.asleepMinutes)} asleep</span>
        {', '}{hoursMinutes(Math.round((new Date(last.wakeTime) - new Date(last.bedTime)) / 60000))} in bed, {last.awakeMinutes} min awake, {clockTime(last.bedTime)} to {clockTime(last.wakeTime)}
      </p>
      <div className="mt-4 flex h-16 items-end gap-1" aria-label={`Last ${recent.length} nights`}>
        {recent.map((n) => (
          <span key={n.date} title={`${shortDate(n.date)}: ${hoursMinutes(n.asleepMinutes)}, ${BAND[n.band].label.toLowerCase()}`}
            className="grow-y flex-1 rounded-[4px]" style={{ height: `${Math.max(8, (n.asleepMinutes / tallest) * 100)}%`, background: BAND[n.band].color }} />
        ))}
      </div>
    </Link>
  )
}

// ------------------------------------------------------------ page


/** Yellow nudge when the week is running out of days for the leg-day goal. */
function LegNudge() {
  const legs = useLegWeek()
  if (!legs.ready || !legNudge({ legDays: legs.thisWeek, goal: legs.goal, date: legs.date })) return null
  return (
    <div role="status" className="mt-5 flex items-center gap-2.5 rounded-2xl bg-same-soft px-4 py-3">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-same" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16.5v.5" /></svg>
      <p className="text-sm font-semibold text-same">{legs.thisWeek === 0 ? 'Legs not trained this week' : `Legs trained ${legs.thisWeek} of ${legs.goal} times this week`}</p>
    </div>
  )
}

export default function Today() {
  const user = useAuth((s) => s.user)
  useUnit()
  // Steps and sleep stay on Activity until a watch fills them: no empty cards here.
  const watch = useWatch()
  const lifts = useQuery({ queryKey: ['lifts'], queryFn: api.lifts })
  const streaks = useQuery({ queryKey: ['streaks'], queryFn: api.streaks })
  const heatmap = useQuery({ queryKey: ['heatmap'], queryFn: () => api.heatmap(371) })
  const plans = useQuery({ queryKey: ['templates'], queryFn: api.listTemplates })
  const recent = useQuery({ queryKey: ['workouts-recent'], queryFn: () => api.listWorkouts(0, 60) })
  const next = plans.data && recent.data ? nextUp({ plans: plans.data, sessions: recent.data.items, total: recent.data.total }) : null
  // Offline with nothing saved yet, the plans never arrive: don't wait for them.
  const loading = [plans, recent].some((q) => q.isPending && q.fetchStatus !== 'paused')
  useReadyForGym(next?.plan)
  const [open, setOpen] = useState(null)
  const [editing, setEditing] = useState(false)
  const bigThree = usePrefs((s) => s.bigThree)
  const builder = useBuilder().on
  const first = user?.displayName?.split(' ')[0]
  // The big three only shows once all three lifts have been logged: no empty cards.
  const bigThreeReady = !!lifts.data && BIG_THREE.every((group) => liftFor(lifts.data, group, bigThree?.[group.key]))

  return (
    <div>
      <p className="text-[15px] font-semibold text-mute">{todayLong()}</p>
      <PageTitle>{first ? `Hey ${first.charAt(0).toUpperCase()}${first.slice(1)}` : 'Today'}</PageTitle>

      <LegNudge />
      {next ? <UpNext next={next} builder={builder} />
        : loading ? <Panel className="mt-5 h-[361px]" aria-hidden="true" />
        : <NoPlan builder={builder} first={!recent.data?.total} />}

      {bigThreeReady && (<>
      <div className="flex items-baseline justify-between">
        <SectionTitle>Your big three</SectionTitle>
        <button type="button" onClick={() => setEditing(true)} className="press text-[15px] font-semibold text-mute hover:text-ink">Edit</button>
      </div>
      <Async query={lifts}>
        {(data) => (
          <div className="-mx-4 grid snap-x snap-mandatory auto-cols-[80%] grid-flow-col gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:auto-cols-auto sm:grid-flow-row sm:grid-cols-3 sm:overflow-visible sm:px-0">
            {BIG_THREE.map((group) => {
              const lift = liftFor(data, group, bigThree?.[group.key])
              const shown = bigThree?.[group.key] && lift ? { ...group, title: lift.exerciseName } : group
              return <LiftCard key={group.key} group={shown} lift={lift} onOpen={() => setOpen({ group: shown, lift })} />
            })}
          </div>
        )}
      </Async>
      </>)}

      <div className="grid items-start gap-x-4 md:grid-cols-2">
        <section className="min-w-0">
          <SectionTitle>This week</SectionTitle>
          <ThisWeek next={next} streaks={streaks.data} watch={watch} />
          {watch && <StepsToday />}
        </section>
        <section className="min-w-0">
          <SectionTitle>Training year</SectionTitle>
          <Panel className="pt-4">
            <p className="px-4 text-sm text-mute">One square per day. The stronger the blue, the more weight moved.</p>
            <Async query={heatmap}>{(data) => <Heatmap days={data} />}</Async>
          </Panel>
          {watch && (<>
            <SectionTitle>Sleep</SectionTitle>
            <SleepCard />
          </>)}
        </section>
      </div>

      {open && <LiftSheet group={open.group} lift={open.lift} onClose={() => setOpen(null)} />}
      {editing && <BigThreeEditor lifts={lifts.data || []} onClose={() => setEditing(false)} />}
    </div>
  )
}
