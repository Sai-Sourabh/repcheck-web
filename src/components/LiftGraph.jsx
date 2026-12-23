import { dotTone, heights } from '../api/liftProgress'
import { dayMonth, num } from '../format'
import { fromKg, unitNow } from '../units'

const COLOR = { up: 'var(--color-up)', same: 'var(--color-same)', down: 'var(--color-down)', plain: 'var(--color-ink)' }

/** A small line of the last sessions, its end in the colour of the group. */
export function Spark({ sessions, dir }) {
  const w = 60, h = 26, pad = 5
  const pts = heights(sessions).map((v, i, all) => [pad + (i * (w - 2 * pad)) / (all.length - 1), h - pad - v * (h - 2 * pad)])
  const [x, y] = pts.at(-1)
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} className="shrink-0" fill="none" aria-hidden="true">
      <path d={`M${pts.map((p) => p.join(' ')).join('L')}`} stroke="var(--color-mute)" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x} cy={y} r="3.6" fill={COLOR[dir]} />
    </svg>
  )
}

/** The sessions of the list under it, one dot each, oldest on the left, with the set written below its dot. */
export default function LiftGraph({ sessions, dir }) {
  const W = 324, H = 120, pad = 14, n = sessions.length
  const pts = heights(sessions).map((v, i) => [(W * (i + 0.5)) / n, H - pad - v * (H - 2 * pad)])
  const weighted = sessions.some((s) => s.kg > 0)
  // "137.5 lbs" six times in a row only fits a small phone a size down.
  const small = n > 4 && sessions.some((s) => num(fromKg(s.kg), 2).length + unitNow().length > 6)
  return (
    <div className="px-2 pt-4 pb-3" aria-hidden="true">
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" fill="none">
        {pts.map(([x, y], i) => <path key={i} d={`M${x} ${y}V${H}`} stroke="var(--color-line)" strokeWidth="1.5" />)}
        <path d={`M${pts.map((p) => p.join(' ')).join('L')}`} stroke="var(--color-ink)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === n - 1 ? 7 : 5} fill={COLOR[dotTone(sessions, i, dir)]} />)}
      </svg>
      <div className={`num mt-2 grid auto-cols-fr grid-flow-col text-center leading-4 whitespace-nowrap ${small ? 'text-[11px] tracking-[-0.02em]' : 'text-xs'}`}>
        {sessions.map((s, i) => (
          <span key={i} className="min-w-0">
            {weighted && <span className="block font-bold">{s.kg > 0 ? `${num(fromKg(s.kg), 2)} ${unitNow()}` : 'BW'}</span>}
            <span className="block font-bold">{s.reps} {s.reps === 1 ? 'rep' : 'reps'}</span>
            <span className="mt-1 block text-mute">{dayMonth(s.date)}</span>
          </span>
        ))}
      </div>
    </div>
  )
}
