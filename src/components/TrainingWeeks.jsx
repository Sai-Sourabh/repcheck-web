import { useMemo } from 'react'
import { addDays, parseIso, today, weekStartOf } from '../api/math'
import { kg, shortDate } from '../format'

const WEEKS = 16
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

/** The last 16 weeks, one row per weekday: blue if you trained, grey if you rested. Fits without scrolling. */
export default function TrainingWeeks({ days }) {
  const { columns, months, average } = useMemo(() => {
    const byDate = new Map(days.map((d) => [d.date, d]))
    const end = today()
    const start = addDays(weekStartOf(end), -7 * (WEEKS - 1))
    const columns = []
    const months = []
    let lastMonth = -1
    let trainedInPastWeeks = 0
    for (let w = 0; w < WEEKS; w++) {
      const weekStart = addDays(start, w * 7)
      const month = parseIso(weekStart).getMonth()
      if (month !== lastMonth) {
        months.push({ column: w, label: parseIso(weekStart).toLocaleDateString('en-GB', { month: 'short' }) })
        lastMonth = month
      }
      columns.push(Array.from({ length: 7 }, (_, i) => {
        const date = addDays(weekStart, i)
        if (date > end) return { date, future: true }
        const day = byDate.get(date)
        const trained = !!day && (day.sessions > 0 || day.volumeKg > 0)
        if (trained && w < WEEKS - 1) trainedInPastWeeks++
        return { date, trained, volumeKg: day?.volumeKg || 0 }
      }))
    }
    return { columns, months, average: Math.round((trainedInPastWeeks / (WEEKS - 1)) * 10) / 10 }
  }, [days])

  const grid = { gridTemplateColumns: `14px repeat(${WEEKS}, minmax(0, 1fr))` }

  return (
    <div className="px-4 pb-4">
      <p className="text-sm text-mute">Last {WEEKS} weeks · {average} days a week on average</p>
      <div className="mt-3 grid items-center gap-[3px]" style={grid}>
        {DAYS.map((label, r) => [
          <span key={`l${r}`} className="text-[11px] leading-none text-mute">{label}</span>,
          ...columns.map((week) => {
            const day = week[r]
            return (
              <span
                key={day.date}
                title={day.future ? undefined : day.trained ? `${shortDate(day.date)}: ${kg(day.volumeKg)} lifted` : `${shortDate(day.date)}: rest`}
                className={`aspect-square rounded-[3px] ${day.future ? 'border border-dashed border-line' : ''}`}
                style={day.future ? undefined : { background: day.trained ? 'var(--color-heat-3)' : 'var(--color-line)' }}
              />
            )
          }),
        ])}
      </div>
      <div className="mt-1.5 grid gap-[3px] text-[11px] text-mute" style={grid}>
        {months.map((m, i) => (
          <span key={m.column} style={{ gridColumn: `${m.column + 2} / ${(months[i + 1]?.column ?? WEEKS) + 2}` }}>{m.label}</span>
        ))}
      </div>
      <div className="mt-3 flex gap-4 text-[13px] text-mute">
        <span className="flex items-center gap-1.5"><span className="h-[11px] w-[11px] rounded-[3px]" style={{ background: 'var(--color-heat-3)' }} />Trained</span>
        <span className="flex items-center gap-1.5"><span className="h-[11px] w-[11px] rounded-[3px]" style={{ background: 'var(--color-line)' }} />Rest</span>
      </div>
    </div>
  )
}
