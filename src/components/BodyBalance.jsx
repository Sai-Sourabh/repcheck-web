import { useQuery } from '@tanstack/react-query'
import { api } from '../api'
import { today } from '../api/math'
import { upperLower } from '../api/legBalance'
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

/** Upper vs lower body over two weeks, as a turning figure, plus leg days against the weekly goal. */
export default function BodyBalance() {
  const volume = useQuery({ queryKey: ['volume', today()], queryFn: () => api.volume(today()) })
  const split = upperLower(volume.data)
  const legs = useLegWeek()
  const legsBehind = (split.total > 0 && split.lowerPct < 30) || (legs.ready && legs.thisWeek < legs.goal && legs.lastWeek < legs.goal)
  return (
    <>
      <Panel>
        <PanelHead title="Upper vs lower" hint="Last 2 weeks, by sets" />
        <div className="space-y-3 px-4 pb-4">
          <FigureToggle />
          <div className="flex items-center gap-4">
            <BodyFigure upperPct={split.upperPct} lowerPct={split.lowerPct} legsBehind={legsBehind} />
            {split.total > 0 ? (
              <div className="space-y-3.5">
                <div><p className="num text-[32px] leading-none font-bold text-up">{split.upperPct}%</p><p className="mt-1 text-sm text-mute">Upper body · {split.upperSets} sets</p></div>
                <div><p className="num text-[32px] leading-none font-bold text-down">{split.lowerPct}%</p><p className="mt-1 text-sm text-mute">Lower body · {split.lowerSets} sets</p></div>
              </div>
            ) : <p className="text-sm text-mute">Log a workout to see your split.</p>}
          </div>
          {split.total > 0 && (
            <div className="flex h-2 gap-0.5 overflow-hidden rounded" aria-hidden="true">
              <span className="bg-up" style={{ width: `${split.upperPct}%` }} />
              <span className="bg-down" style={{ width: `${split.lowerPct}%` }} />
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
