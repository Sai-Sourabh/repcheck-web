import { useQuery } from '@tanstack/react-query'
import { api } from '../api'
import { today } from '../api/math'
import { bodyTones, upperLower, weeklyTarget } from '../api/legBalance'
import { activePlan } from '../api/nextUp'
import { useLegWeek } from '../lib/useLegWeek'
import { Panel, PanelHead } from './ui'
import BodyFigure, { FigureToggle } from './BodyFigure'

function LegWeek({ label, done, goal, current }) {
  const met = done >= goal
  const tone = met ? 'text-up' : current ? 'text-same' : 'text-down'
  const note = met ? 'Done' : current ? `${goal - done} to go` : `Missed ${goal - done}`
  return (
    <div className="rounded-xl bg-chalk p-3">
      <p className="text-[13px] text-mute">{label}</p>
      <p className="num text-[22px] font-bold">{done} of {goal}</p>
      <p className={`text-[13px] font-semibold ${tone}`}>{note}</p>
    </div>
  )
}

const TEXT = { green: 'text-up', red: 'text-down', plain: 'text-ink' }
const BAR = { green: 'bg-up', red: 'bg-down', plain: 'bg-mute' }

function Half({ label, pct, done, target, tone }) {
  return (
    <div>
      <p className={`num text-[32px] leading-none font-bold ${TEXT[tone]}`}>{pct}%</p>
      <p className="mt-1 text-sm text-mute">{label}</p>
      <p className="num text-sm text-mute">{done} of {target} sets this week</p>
    </div>
  )
}

/** Upper vs lower body over two weeks, as a turning figure, plus leg days against the weekly goal. */
export default function BodyBalance() {
  const volume = useQuery({ queryKey: ['volume', today()], queryFn: () => api.volume(today()) })
  const split = upperLower(volume.data)
  const legs = useLegWeek()
  const plans = useQuery({ queryKey: ['templates'], queryFn: api.listTemplates })
  const target = weeklyTarget(activePlan(plans.data || [], legs.sessions), volume.data?.muscles)
  const ready = legs.ready && plans.isSuccess && volume.isSuccess
  const done = legs.sets.thisWeek
  const tones = ready ? bodyTones({ ...legs.sets, target, date: legs.date }) : { upper: 'plain', lower: 'plain' }
  return (
    <>
      <Panel>
        <PanelHead title="Upper vs lower" hint="Share of sets, last 2 weeks" />
        <div className="space-y-3 px-4 pb-4">
          <FigureToggle />
          <div className="flex items-center gap-4">
            <BodyFigure upperPct={split.upperPct} lowerPct={split.lowerPct} tones={tones} />
            {split.total > 0 ? (
              <div className="space-y-3.5">
                <Half label="Upper body" pct={split.upperPct} done={done.upper} target={target.upper} tone={tones.upper} />
                <Half label="Lower body" pct={split.lowerPct} done={done.lower} target={target.lower} tone={tones.lower} />
              </div>
            ) : <p className="text-sm text-mute">Log a workout to see your split.</p>}
          </div>
          {split.total > 0 && (
            <div className="flex h-2 gap-0.5 overflow-hidden rounded" aria-hidden="true">
              <span className={BAR[tones.upper]} style={{ width: `${split.upperPct}%` }} />
              <span className={`${BAR[tones.lower]} ${tones.lower === 'plain' && tones.upper === 'plain' ? 'opacity-50' : ''}`} style={{ width: `${split.lowerPct}%` }} />
            </div>
          )}
        </div>
      </Panel>
      <Panel>
        <PanelHead title="Leg days" hint={`Goal: ${legs.goal} a week`} />
        <div className="grid grid-cols-2 gap-2 px-4">
          <LegWeek label="Last week" done={legs.lastWeek} goal={legs.goal} />
          <LegWeek label="This week" done={legs.thisWeek} goal={legs.goal} current />
        </div>
        <p className="px-4 pt-2.5 pb-4 text-[13px] leading-snug text-mute">A workout counts as a leg day when most of its sets are quads, hamstrings, glutes or calves.</p>
      </Panel>
    </>
  )
}
