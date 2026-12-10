import { num } from '../format'
import { liftedLike } from '../api/liftedLike'

// Three tiles for a finished workout: sets, weight moved and time, each with its own picture.
const TONES = {
  sets: { c: '#4c8dff' },
  volume: { c: '#ff6b61' },
  time: { c: '#f2c14e' },
}

function Tile({ tone, icon, value, unit, note }) {
  const c = TONES[tone].c
  return (
    <span className="flex min-w-0 flex-col rounded-2xl px-3 py-2.5" style={{ background: `color-mix(in srgb, ${c} 13%, transparent)` }}>
      <span className="flex items-center gap-1.5" style={{ color: c }}>{icon}<span className="text-[12px] font-semibold">{unit}</span></span>
      <span className="num mt-0.5 truncate text-[22px] leading-tight font-bold text-ink">{value}</span>
      {note && <span className="truncate text-[11px] text-mute">{note}</span>}
    </span>
  )
}

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' }
// a little stack of plates
const SetsIcon = (
  <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true"><rect x="3" y="3" width="14" height="3.4" rx="1.4" {...stroke} /><rect x="3" y="8.3" width="14" height="3.4" rx="1.4" {...stroke} /><rect x="3" y="13.6" width="14" height="3.4" rx="1.4" {...stroke} /></svg>
)
// a dumbbell
const VolumeIcon = (
  <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true"><path d="M6 10h8" {...stroke} /><rect x="2.5" y="6" width="3.5" height="8" rx="1.2" {...stroke} /><rect x="14" y="6" width="3.5" height="8" rx="1.2" {...stroke} /></svg>
)
// a clock face that fills with the session, a full ring at 2 hours
function TimeIcon({ minutes }) {
  const r = 7, c = 2 * Math.PI * r, k = Math.min(1, minutes / 120)
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4 -rotate-90" aria-hidden="true">
      <circle cx="10" cy="10" r={r} fill="none" stroke="currentColor" strokeOpacity=".3" strokeWidth="2.6" />
      <circle cx="10" cy="10" r={r} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeDasharray={`${c * k} ${c}`} />
    </svg>
  )
}

export default function WorkoutStats({ sets, volumeKg, minutes }) {
  const tonnes = volumeKg >= 10000
  return (
    <span className={`mt-2.5 grid gap-2 ${minutes ? 'grid-cols-3' : 'grid-cols-2'}`}>
      <Tile tone="sets" icon={SetsIcon} unit={sets === 1 ? 'set' : 'sets'} value={num(sets, 0)} note={sets >= 20 ? 'big session' : null} />
      <Tile tone="volume" icon={VolumeIcon} unit={tonnes ? 'tonnes' : 'kg lifted'} value={tonnes ? num(volumeKg / 1000, 1) : num(volumeKg, 0)} note={liftedLike(volumeKg)} />
      {minutes ? <Tile tone="time" icon={<TimeIcon minutes={minutes} />} unit="minutes" value={num(minutes, 0)} note={minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : null} /> : null}
    </span>
  )
}
