import { useQuery } from '@tanstack/react-query'
import { api } from '../api'
import { today, weekStartOf } from '../api/math'
import { splitVerdict, tooEarly, upperLower } from '../api/legBalance'
import { useLegWeek } from '../lib/useLegWeek'
import { Panel } from './ui'
import BodyFigure from './BodyFigure'

const TEXT = { green: 'text-up', yellow: 'text-same', red: 'text-down', plain: 'text-ink' }
const BAR = { green: 'bg-up', yellow: 'bg-same', red: 'bg-down', plain: 'bg-ink' }

const Half = ({ pct, word, tone, className = '' }) => (
  <span className={className}>
    <span className={`num block text-[28px] leading-8 font-bold ${TEXT[tone]}`}>{pct}%</span>
    <span className="text-sm text-mute">{word}</span>
  </span>
)

/** Upper vs lower body over the last two weeks: the turning figure, one bar, and what a good split is. */
export default function BodyBalance() {
  const week = weekStartOf(today()) // the same question the volume list asks, so it is only asked once
  const volume = useQuery({ queryKey: ['volume', week], queryFn: () => api.volume(week) })
  const legs = useLegWeek()
  const split = upperLower(volume.data)
  if (!volume.isSuccess || !legs.ready) return null
  const verdict = splitVerdict(split, tooEarly(legs.sets.lastWeek, legs.date))
  // Both halves good: one of them stays white, or the bar would be one green block.
  const upper = verdict.upper === 'green' ? 'plain' : verdict.upper
  const figure = (tone) => (tone === 'yellow' ? 'plain' : tone)
  return (
    <Panel className="flex items-center gap-4 p-4">
      <div className="h-[220px] w-[110px] shrink-0"><div className="origin-top-left scale-[.7333]">
        <BodyFigure upperPct={split.upperPct} lowerPct={split.lowerPct} tones={{ upper: figure(verdict.upper), lower: figure(verdict.lower) }} />
      </div></div>
      <div className="min-w-0 flex-1">
        <h2 className="text-xl leading-6 font-bold">{verdict.title}</h2>
        <p className="mt-1 text-sm text-mute">{split.total > 0 ? 'Your last 2 weeks' : 'Log a workout to see your split.'}</p>
        {split.total > 0 && (
          <>
            <div className="mt-4 flex justify-between">
              <Half pct={split.upperPct} word="upper" tone={upper} />
              <Half pct={split.lowerPct} word="lower" tone={verdict.lower} className="text-right" />
            </div>
            <div className="mt-2 flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
              <span className={`rounded-r-[2px] ${BAR[upper]}`} style={{ width: `${split.upperPct}%` }} />
              <span className={`flex-1 rounded-l-[2px] ${verdict.lower === 'plain' ? 'bg-hint' : BAR[verdict.lower]}`} />
            </div>
          </>
        )}
        <p className="mt-4 text-sm leading-5">A good split is 60% upper and 40% lower.</p>
        {legs.goal > 0 && <p className="mt-1 text-sm text-mute">{legs.thisWeek} of {legs.goal} leg days this week</p>}
      </div>
    </Panel>
  )
}
