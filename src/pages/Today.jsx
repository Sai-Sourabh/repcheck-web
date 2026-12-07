import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api'
import { ago, num } from '../format'
import { useAuth, useDraft } from '../store'
import Heatmap from '../components/Heatmap'
import { Async, Button, CountUp, Delta, PageTitle, Panel, PanelHead, PrBadge, Spark } from '../components/ui'
import { BIG_THREE, changeText, pickLift, setLabel, trendValues } from '../api/trend'
import { nextUp, weekLine } from '../api/nextUp'
import { useStartFromDay } from '../api/startDay'

function StreakBlock({ title, streak, unit }) {
  const pct = Math.min(100, (streak.weekProgress / streak.weekGoal) * 100)
  return (
    <div className="p-4">
      <p className="text-sm font-medium text-mute">{title}</p>
      <p className="mt-1 flex items-baseline gap-2">
        <span className="num text-6xl leading-none font-extrabold text-display"><CountUp value={streak.currentStreak} digits={0} duration={700} /></span>
        <span className="text-mute">{streak.currentStreak === 1 ? 'week' : 'weeks'} in a row</span>
      </p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-chalk" role="progressbar" aria-valuemin={0}
        aria-valuemax={streak.weekGoal} aria-valuenow={Math.min(streak.weekProgress, streak.weekGoal)} aria-label={`${title} this week`}>
        <div className={`grow-x h-full rounded-full ${streak.goalMetThisWeek ? 'bg-up' : 'bg-plate'}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-sm text-mute">
        <span className="font-semibold text-ink">{num(streak.weekProgress, 0)}</span> of {num(streak.weekGoal, 0)} {unit} this week.
        {' '}Best {streak.longestStreak}. {streak.freezeTokens} {streak.freezeTokens === 1 ? 'freeze' : 'freezes'} left.
      </p>
    </div>
  )
}

function TrendCard({ group, lift }) {
  const navigate = useNavigate()
  const history = useQuery({ queryKey: ['history', lift?.exerciseId], queryFn: () => api.exerciseHistory(lift.exerciseId), enabled: !!lift })

  if (!lift) {
    return (
      <div className="flex flex-col p-4">
        <p className="font-semibold">{group.title}</p>
        <p className="mt-3 text-mute">Not logged yet.</p>
        <Link to="/log" className="mt-auto pt-3 text-sm font-semibold text-accent underline underline-offset-2">Log it</Link>
      </div>
    )
  }
  const points = (history.data || []).slice(-10)
  const latest = points.at(-1)
  const previous = points.at(-2)
  return (
    <button type="button" onClick={() => navigate(`/progress?tab=lifts&exercise=${lift.exerciseId}`)}
      className="flex flex-col p-4 text-left transition-colors hover:bg-chalk/60">
      <span className="flex w-full items-baseline justify-between gap-2">
        <span className="font-semibold">{group.title}</span>
        <span className="text-sm text-mute">{ago(lift.sessionDate)}</span>
      </span>
      {lift.exerciseName !== group.names[0] && <span className="text-sm text-mute">{lift.exerciseName}</span>}
      {latest ? (
        <>
          <span className="num mt-2 text-3xl leading-9 font-extrabold">{setLabel(latest)}</span>
          <span className="mt-1 flex flex-wrap items-center gap-2">
            {previous ? <Delta direction={latest.deltaDirection} text={changeText(latest, previous)} /> : <span className="text-sm text-mute">First time logged</span>}
            {lift.pr && <PrBadge />}
          </span>
          <span className="mt-3 block w-full"><Spark values={trendValues(points)} direction={latest.deltaDirection} width={240} height={44} /></span>
          <span className="mt-1 text-xs text-mute">Top set, last {points.length} {points.length === 1 ? 'session' : 'sessions'}</span>
        </>
      ) : (
        <span className="mt-3 text-mute">Loading…</span>
      )}
    </button>
  )
}

/** What to train next. 6+ day plans follow the calendar; shorter plans follow their order, so a skipped day comes up next. */
function UpNext({ plans, sessions }) {
  const navigate = useNavigate()
  const draftActive = useDraft((s) => s.active)
  const { startFromDay, busy } = useStartFromDay()
  const next = nextUp({ plans, sessions })
  if (!next) return null
  const { plan, day, mode, status, when, missed, week, last } = next
  const heading = status === 'rest' ? 'Rest day' : status === 'done' ? 'Done for today' : `Today: ${day.name}`
  const sub = status === 'today' ? null : `${when}: ${day.name}`
  let why = null
  if (mode === 'calendar' && missed.length) why = `Missed this week: ${missed.join(', ')}. Your ${plan.days.length}-day plan sticks to the calendar.`
  else if (mode === 'order' && last && status === 'today') why = `Last workout: ${last.name}, ${ago(last.sessionDate).toLowerCase()}. Your plan picks up where you left off.`
  const go = async () => { await startFromDay(plan, day); navigate('/log') }
  return (
    <Panel className="p-4">
      <p className="text-sm font-medium text-mute">{plan.name}</p>
      <p className="mt-1 text-2xl font-extrabold">{heading}</p>
      {sub && <p className="mt-1 font-semibold">{sub}</p>}
      {day.exercises.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {day.exercises.map((e) => <li key={e.exerciseId} className="rounded-full bg-chalk px-3 py-1 text-sm">{e.exerciseName}</li>)}
        </ul>
      )}
      {why && <p className="mt-3 text-sm text-mute">{why}</p>}
      <p className="mt-1 text-sm text-mute">{weekLine(week)}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {draftActive
          ? <Link to="/log"><Button size="lg">Resume workout</Button></Link>
          : <Button size="lg" disabled={busy !== null || day.exercises.length === 0} onClick={go}>{busy ? 'Starting…' : `Start ${day.name}`}</Button>}
        <Link to="/log"><Button size="lg" variant="quiet">Pick another</Button></Link>
      </div>
    </Panel>
  )
}

export default function Today() {
  const user = useAuth((s) => s.user)
  const draftActive = useDraft((s) => s.active)
  const lifts = useQuery({ queryKey: ['lifts'], queryFn: api.lifts })
  const streaks = useQuery({ queryKey: ['streaks'], queryFn: api.streaks })
  const heatmap = useQuery({ queryKey: ['heatmap'], queryFn: () => api.heatmap(371) })
  const plans = useQuery({ queryKey: ['templates'], queryFn: api.listTemplates })
  const recent = useQuery({ queryKey: ['workouts-recent'], queryFn: () => api.listWorkouts(0, 40) })
  const hasPlan = (plans.data || []).length > 0

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <PageTitle>{user?.displayName ? `Hey ${user.displayName.split(' ')[0]}` : 'Today'}</PageTitle>
          <p className="mt-2 text-mute">Are your lifts going up? Here is how the big three are moving.</p>
        </div>
        {!hasPlan && <Link to="/log"><Button size="lg">{draftActive ? 'Resume workout' : 'Start workout'}</Button></Link>}
      </div>

      {hasPlan && recent.data && <UpNext plans={plans.data} sessions={recent.data.items} />}

      <Panel>
        <PanelHead title="Your big three" hint="Your best set each session. Green means more weight or more reps than last time." />
        <Async query={lifts}>
          {(data) => (
            <div className="grid divide-y divide-line border-t border-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {BIG_THREE.map((group) => <TrendCard key={group.key} group={group} lift={pickLift(data, group)} />)}
            </div>
          )}
        </Async>
        <div className="border-t border-line px-4 py-3">
          <Link to="/progress?tab=lifts" className="text-sm font-semibold text-accent underline underline-offset-2">All your lifts</Link>
        </div>
      </Panel>

      <Panel>
        <Async query={streaks}>
          {(data) => (
            <div className="grid divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              <StreakBlock title="Workout streak" streak={data.workout} unit="workouts" />
              <StreakBlock title="Steps streak" streak={data.steps} unit="steps" />
            </div>
          )}
        </Async>
      </Panel>

      <Panel>
        <PanelHead title="Training year" hint="One brick per day, coloured by how much weight you moved." />
        <Async query={heatmap}>{(data) => <Heatmap days={data} />}</Async>
      </Panel>

    </div>
  )
}
