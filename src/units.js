// Every weight is saved in kg. This file turns it into what the lifter sees and types, and back.
const LB = 0.45359237
/** The two usual pin steps in each unit: 5 lbs is the 2.5 kg jump, 10 lbs the 5 kg one. */
export const PIN_STEPS = { kg: [2.5, 5], lbs: [5, 10] }
export const DEFAULT_PIN_STEP = PIN_STEPS.kg[0]

let now = { unit: 'kg', pinStep: DEFAULT_PIN_STEP }
/** Called by the settings store, so plain functions know the unit too. */
export const setUnits = ({ unit, pinStep }) => { now = { unit: unit === 'lbs' ? 'lbs' : 'kg', pinStep: Number(pinStep) > 0 ? Number(pinStep) : PIN_STEPS[unit]?.[0] ?? DEFAULT_PIN_STEP } }
export const unitNow = () => now.unit

/** kg -> the number to show. Saving to 0.01 kg moves a weight typed in lbs by a hair, so it snaps back. */
export function fromKg(kg) {
  const v = Number(kg) || 0
  if (now.unit === 'kg') return v
  const lbs = v / LB, quarter = Math.round(lbs * 4) / 4
  return Math.abs(lbs - quarter) < 0.02 ? quarter : Math.round(lbs * 10) / 10
}

/** The number typed -> kg, to 0.01. */
export const toKg = (shown) => (now.unit === 'kg' ? Number(shown) || 0 : Math.round((Number(shown) || 0) * LB * 100) / 100)

/** The same pin step in the other unit: 2.5 kg and 5 lbs swap, so do 5 kg and 10 lbs, a custom one is converted. */
export function convertPinStep(step, to) {
  const from = to === 'lbs' ? 'kg' : 'lbs', i = PIN_STEPS[from].indexOf(Number(step))
  if (i >= 0) return PIN_STEPS[to][i]
  return Math.max(0.5, Math.round((to === 'lbs' ? step / LB : step * LB) * 2) / 2)
}

/** Weight goes up with a pin: machine stacks and cables. */
export const isPinLoaded = (equipment) => equipment === 'PIN_LOADED' || equipment === 'CABLE'

/** The smallest sensible jump in kg: 2.5 kg on most lifts, less on light dumbbells. The backend judges with the same one. */
export function weightStep(w) {
  return w >= 20 ? 2.5 : w >= 8 ? 2 : 1
}

/** The smallest jump at this weight, in the unit shown. */
function stepAt(shown, equipment) {
  if (isPinLoaded(equipment)) return now.pinStep
  return now.unit === 'kg' ? weightStep(shown) : shown >= 20 ? 5 : 2.5
}

const isWhole = (v) => Math.abs(v - Math.round(v)) < 1e-6
/** A number someone would load. 80 kg reads as 176.4 lbs, which no gym has. */
const loadable = (v) => isWhole(v * 4) || (now.unit === 'kg' && isWhole(v * 10))

/** One step up (1) or down (-1) from a weight in kg, landing on something that can be loaded. Returns kg. */
export function stepWeight(kg, direction, equipment) {
  const shown = fromKg(kg), step = stepAt(shown, equipment)
  let next = shown + direction * step
  if (!loadable(shown)) {
    next = Math.round(next / step) * step
    if ((next - shown) * direction <= 0) next += direction * step
  }
  return toKg(Math.max(0, next))
}

/** The same weight if it can be loaded, else the nearest that can: 82.5 kg is asked for as 180 lbs, not 181.9. */
export function nearestLoad(kg, equipment) {
  const shown = fromKg(kg), step = stepAt(shown, equipment)
  return loadable(shown) ? kg : toKg(Math.max(step, Math.round(shown / step) * step))
}

/** The pin step in kg, for judging a set where the pin moved down one step as advised. */
export const stepKg = (kg, equipment) => toKg(stepAt(fromKg(kg), equipment))
