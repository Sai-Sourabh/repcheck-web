import { num } from '../format'
import { liftedLike } from '../api/liftedLike'
import { fromKg, unitNow } from '../units'

// Sets, weight moved and time for one workout: three numbers, no boxes.
// Hierarchy comes from size and opacity alone; the unit sits small beside its number.
function Stat({ value, unit, label, children }) {
  return (
    <span className="flex min-w-0 flex-col px-3 first:pl-0 [&+&]:border-l [&+&]:border-line">
      <span className="num whitespace-nowrap text-[24px] leading-none font-semibold tracking-[-0.025em] text-ink">
        {value}{unit && <span className="ml-0.5 text-[14px] font-medium tracking-normal text-mute">{unit}</span>}
      </span>
      <span className="mt-1.5 truncate text-[12px] text-mute">{children || label}</span>
    </span>
  )
}

export default function WorkoutStats({ sets, volumeKg, minutes, best = false }) {
  // Past 10 tonnes: tonnes, or thousands of pounds.
  const big = volumeKg >= 10000, moved = fromKg(volumeKg), lbs = unitNow() === 'lbs'
  return (
    <span className={`mt-3 grid ${minutes ? 'grid-cols-[minmax(0,.75fr)_minmax(0,1.45fr)_minmax(0,1fr)]' : 'grid-cols-[minmax(0,.75fr)_minmax(0,2fr)]'}`}>
      <Stat value={num(sets, 0)} label={sets === 1 ? 'set' : 'sets'} />
      <Stat value={big ? num(moved / 1000, 1) : num(moved, 0)} unit={big ? (lbs ? 'k lbs' : 't') : unitNow()}>
        {/* what that weight looks like; your biggest session in the list gets a green dot */}
        {best && <span className="mr-1.5 inline-block h-1.5 w-1.5 -translate-y-px rounded-full bg-up align-middle" aria-label="Most volume" />}
        {liftedLike(volumeKg) || 'lifted'}
      </Stat>
      {minutes ? <Stat value={num(minutes, 0)} unit="min" label="training" /> : null}
    </span>
  )
}
