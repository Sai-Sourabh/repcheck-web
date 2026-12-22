import { useRef, useState } from 'react'
import { addDays, parseIso, today, weekStartOf } from '../api/math'
import SpringSheet from './SpringSheet'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const monthOf = (isoDate) => `${isoDate.slice(0, 7)}-01`
const shiftMonth = (first, by) => monthOf(addDays(first, by > 0 ? 31 : -1))

/** The six or fewer weeks (Monday first) a month touches. */
export function weeksOf(first) {
  const weeks = []
  for (let day = weekStartOf(first); day < shiftMonth(first, 1); day = addDays(day, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(day, i)))
  }
  return weeks
}

const Arrow = ({ d }) => <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>

/** A month calendar in our own bottom sheet. Days after max can't be picked. A tap picks and closes. */
export default function DateSheet({ title, value, max, onPick, onClose }) {
  const [month, setMonth] = useState(monthOf(value))
  const grid = useRef(null)
  const name = parseIso(month).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
  const lastMonth = max && shiftMonth(month, 1) > max

  // Arrow keys walk the days, across months too.
  const onKeyDown = (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    const from = e.target.dataset?.date
    if (!step || !from) return
    e.preventDefault()
    const to = addDays(from, step)
    if (max && to > max) return
    setMonth(monthOf(to))
    requestAnimationFrame(() => grid.current?.querySelector(`[data-date="${to}"]`)?.focus())
  }

  return (
    <SpringSheet open onClose={onClose} label={title}>
      {(close) => (
        <>
          <h2 className="text-center text-lg font-semibold">{title}</h2>
          <div className="mt-2 flex items-center justify-between">
            <button type="button" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month" className="press grid h-11 w-11 place-items-center rounded-xl"><Arrow d="m15 6-6 6 6 6" /></button>
            <span className="num font-semibold" aria-live="polite">{name}</span>
            <button type="button" disabled={lastMonth} onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month" className="press grid h-11 w-11 place-items-center rounded-xl disabled:opacity-25"><Arrow d="m9 6 6 6-6 6" /></button>
          </div>
          <div className="mt-1 grid grid-cols-7 text-center text-xs text-mute" aria-hidden="true">{DAYS.map((d) => <span key={d}>{d}</span>)}</div>
          {/* Always six rows tall, so the sheet doesn't jump between months. */}
          <div ref={grid} onKeyDown={onKeyDown} className="mt-1 grid min-h-[276px] auto-rows-[46px] grid-cols-7 content-start">
            {weeksOf(month).flat().map((day) => {
              if (monthOf(day) !== month) return <span key={day} />
              const on = day === value
              return (
                <button key={day} type="button" data-date={day} disabled={!!max && day > max} aria-pressed={on}
                  aria-label={parseIso(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
                  onClick={() => { if (!on) onPick(day); close() }}
                  className={`press num mx-auto grid h-11 w-11 place-items-center rounded-full text-[17px] disabled:opacity-25 ${on ? 'bg-solid font-bold text-on-solid' : day === today() ? 'font-bold ring-1 ring-ink ring-inset' : ''}`}>
                  {Number(day.slice(8))}
                </button>
              )
            })}
          </div>
        </>
      )}
    </SpringSheet>
  )
}
