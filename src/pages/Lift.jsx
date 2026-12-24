import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { DEMO, api } from '../api'
import { RECENT, changeInFull, dotTone, topSet, trendOf } from '../api/liftProgress'
import { setLabel } from '../api/trend'
import { gripName, variantKey, variantLabel } from '../api/variants'
import { dayMonth, plural, shortDate, weight } from '../format'
import { useUnit } from '../store'
import LiftGraph from '../components/LiftGraph'
import { Async, Empty, Notice, Panel, Select } from '../components/ui'

const TONE = { up: 'text-up', same: 'text-same', down: 'text-down', plain: 'text-mute', new: 'text-mute' }
const label = (s) => setLabel({ bestWeightKg: s.kg, bestReps: s.reps })

/** Ways this lift was done, newest first; more than one shows a picker. */
function waysOf(points) {
  const ways = [...new Map([...points].reverse().map((p) => [variantKey(p), p])).values()]
  const gripped = ways.some((w) => gripName(w.grip))
  return ways.map((w) => ({ key: variantKey(w), label: variantLabel(w) || (gripped ? 'No grip saved' : 'Both sides') }))
}

/** The heaviest hitting set ever, by estimated 1RM, then reps. */
const bestOf = (points) => points.reduce((a, b) => (b.bestOneRm > a.bestOneRm || (b.bestOneRm === a.bestOneRm && b.bestReps > a.bestReps) ? b : a))

function Sessions({ points, warning }) {
  const all = points.map(topSet), six = all.slice(-RECENT), trend = trendOf(six)
  const best = bestOf(points), last = points.at(-1)
  return (
    <>
      <p className="num text-[40px] leading-[1.1] font-bold">{label(six.at(-1))}</p>
      <p className={`mt-1 text-[17px] font-semibold ${TONE[trend.dir]}`}>{trend.dir === 'new' ? 'Logged once. The next one shows the change.' : `${trend.dir === 'same' || trend.text === 'New best' || trend.text === 'Down' ? trend.text : changeInFull(six.at(-1), six[0])} ${trend.text === 'Same' ? 'as' : trend.dir === 'same' ? 'with' : 'since'} ${dayMonth(six[0].date)}`}</p>
      {warning && <div className="mt-3"><Notice tone="warn">{warning}</Notice></div>}
      <div className="mt-5 mb-2 flex items-baseline justify-between gap-3">
        <h2 className="text-xl leading-6 font-bold">Top set, last {plural(six.length, 'session')}</h2>
        {six.some((s) => s.verdict === 'UP') && <span className="flex shrink-0 items-center gap-1.5 text-sm text-mute"><span className="h-2.5 w-2.5 rounded-full bg-up" />New best</span>}
      </div>
      <Panel className="overflow-hidden">
        {six.length > 1 && <LiftGraph sessions={six} dir={trend.dir} />}
        <ul className={`divide-y divide-line ${six.length > 1 ? 'border-t border-line' : ''}`}>
          {six.map((s, i) => ({ s, i, before: all[all.length - six.length + i - 1] })).reverse().map(({ s, i, before }) => (
            <li key={i} className="num flex items-center gap-3 px-4 py-3">
              <span className="flex-1 text-mute">{shortDate(s.date)}</span>
              <span className="font-bold">{label(s)}</span>
              <span className={`min-w-[66px] text-right text-sm font-bold ${TONE[dotTone(six, i, trend.dir)]}`}>{before ? changeInFull(s, before) : 'First'}</span>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel className="num mt-2 divide-y divide-line px-4">
        <p className="flex justify-between gap-3 py-3"><span className="font-semibold">Best ever</span><span><span className="mr-2 text-mute">{dayMonth(best.sessionDate)}</span><span className="font-bold">{setLabel(best)}</span></span></p>
        {last.formPct != null && <p className="flex justify-between gap-3 py-3"><span className="font-semibold">Clean reps last time</span><span className={`font-bold ${last.formPct < 80 ? 'text-same' : ''}`}>{Math.round(last.formPct)}%</span></p>}
      </Panel>
    </>
  )
}

/** One lift: where it stands, its last six sessions as a line and as a list, and its best. */
export default function Lift() {
  useUnit()
  const { id } = useParams(), navigate = useNavigate()
  const lifts = useQuery({ queryKey: ['lifts'], queryFn: api.lifts })
  const history = useQuery({ queryKey: ['history', id], queryFn: () => api.exerciseHistory(id) })
  const [way, setWay] = useState(null)
  useEffect(() => { window.scrollTo(0, 0) }, [])
  const lift = lifts.data?.find((l) => l.exerciseId === id)
  const ways = waysOf(history.data || [])
  const shown = ways.some((w) => w.key === way) ? way : lift ? variantKey(lift) : ways[0]?.key
  return (
    <div>
      <header className={`-mt-4 -ml-2.5 flex min-h-12 items-center gap-1 ${DEMO ? 'pt-2' : 'pt-[calc(env(safe-area-inset-top)+12px)]'} pb-3`}>
        <button type="button" aria-label="Back" onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/progress', { replace: true }))} className="press grid h-12 w-11 shrink-0 place-items-center">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
        </button>
        <h1 className="min-w-0 text-xl leading-6 font-bold">{lift?.exerciseName || ' '}</h1>
      </header>
      <Async query={history} empty={<Panel><Empty title="Not logged yet">It shows up here after your next workout with it.</Empty></Panel>}>
        {(points) => (
          <>
            {ways.length > 1 && (
              <Select title={ways.some((w) => /^(Bar|MAG)/.test(w.label)) ? 'Grip' : 'Sides'} value={shown} onChange={(e) => setWay(e.target.value)} className="mb-4 !w-auto max-w-full">
                {ways.map((w) => <option key={w.key} value={w.key}>{w.label}</option>)}
              </Select>
            )}
            <Sessions points={points.filter((p) => variantKey(p) === shown)} warning={lift?.formWarning && variantKey(lift) === shown ? lift.formWarning.replace(/[\d.,]+ kg/, () => weight(lift.suggestedWeightKg)) : null} />
          </>
        )}
      </Async>
    </div>
  )
}
