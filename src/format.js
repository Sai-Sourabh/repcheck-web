import { daysBetween, parseIso, today } from './api/math'
import { fromKg, unitNow } from './units'

/** 82.5 -> "82.5", 80 -> "80", 1234.5 -> "1,234.5" */
export const num = (v, digits = 1) =>
  v == null ? '-' : Number(v).toLocaleString('en-US', { maximumFractionDigits: digits })

/** A load in the lifter's unit, from kg: "82.5 kg" or "182 lbs". */
export const weight = (kg) => `${num(fromKg(kg))} ${unitNow()}`
/** Weight moved in total. Pounds run into five figures, so those come without decimals. */
export const lifted = (kg) => `${num(fromKg(kg), unitNow() === 'kg' ? 1 : 0)} ${unitNow()}`

/** 0.5-step set counts: 12 -> "12", 12.5 -> "12.5" */
export const sets = (v) => num(v, 1)

export const shortDate = (isoDate) =>
  parseIso(isoDate).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

export const dayMonth = (isoDate) => parseIso(isoDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

export function ago(isoDate) {
  const days = daysBetween(isoDate, today())
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 7) return `${days} days ago`
  // Past a week, a date reads better than "23 days ago".
  return parseIso(isoDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

const rules = new Intl.PluralRules('en-GB')
/** plural(1, 'set') -> "1 set", plural(3, 'set') -> "3 sets" */
export const plural = (n, one, many = `${one}s`) => `${n} ${rules.select(n) === 'one' ? one : many}`

/** "100 × 8", or "100 × 8 (6 clean)" when form broke before the end. */
export function setText(set) {
  const load = Number(set.weightKg) > 0 ? num(fromKg(set.weightKg)) : 'BW'
  const hold = Number(set.holdSeconds) > 0 ? `, ${set.holdSeconds}s hold` : ''
  const base = `${load} × ${set.reps}${hold}`
  return set.cleanReps != null && set.cleanReps < set.reps ? `${base} (${set.cleanReps} clean)` : base
}

export const titleCase = (s) => (s ? s.charAt(0) + s.slice(1).toLowerCase() : '')

export function clock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}
