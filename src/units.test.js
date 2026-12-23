import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PIN_STEPS, convertPinStep, fromKg, setUnits, stepWeight, toKg } from './units'
import { nextTarget } from './api/progression'
import { changeText, setLabel } from './api/trend'
import { judgeTopV3, judgeTopV4 } from './api/math'
import { lifted, setText, weight } from './format'
import { watchConnected } from './lib/useWatch'

const kg = (pinStep = 2.5) => setUnits({ unit: 'kg', pinStep })
const lbs = (pinStep = 5) => setUnits({ unit: 'lbs', pinStep })
const s = (weightKg, reps) => ({ weightKg, reps })
afterEach(() => kg())

describe('pounds', () => {
  beforeEach(() => lbs())
  it('gives back exactly what was typed, for every weight in the gym', () => {
    for (let w = 1.25; w <= 1000; w += 1.25) expect(fromKg(toKg(w))).toBe(w)
    for (let w = 0.5; w <= 1000; w += 0.5) expect(fromKg(toKg(w))).toBe(w)
  })
  it('reads old kg weights in pounds', () => {
    expect(weight(80)).toBe('176.4 lbs')
    expect(weight(0)).toBe('0 lbs')
    expect(lifted(5000)).toBe('11,023 lbs')
    expect(setText(s(toKg(135), 8))).toBe('135 × 8')
    expect(setLabel({ bestWeightKg: toKg(225), bestReps: 5 })).toBe('225 lbs × 5')
  })
  it('says what changed in pounds', () => {
    const p = (w, bestReps) => ({ bestWeightKg: toKg(w), bestReps })
    expect(changeText(p(140, 6), p(135, 6))).toBe('+5 lbs vs last time')
    expect(changeText(p(132.5, 6), p(135, 6))).toBe('−2.5 lbs vs last time')
  })
  it('goes up by 5 on a bar and 2.5 on small dumbbells', () => {
    expect(nextTarget([s(toKg(135), 12)], { equipment: 'BARBELL' }).headline).toBe('Go up to 140 lbs')
    expect(nextTarget([s(toKg(12.5), 12)], { equipment: 'DUMBBELL' }).headline).toBe('Go up to 15 lbs')
  })
  it('lands on a weight that exists after switching from kg', () => {
    expect(nextTarget([s(80, 12)], { equipment: 'BARBELL' }).headline).toBe('Go up to 180 lbs')
    expect(nextTarget([s(80, 4)], { equipment: 'BARBELL' }).headline).toBe('Lower the weight on set 1')
    expect(fromKg(stepWeight(80, -1, 'BARBELL'))).toBe(170)
  })
  it('asks for the nearest real weight when it stays the same', () => {
    const t = nextTarget([s(82.5, 6), s(0, 8)], { equipment: 'BARBELL' })
    expect(t.last).toBe('181.9 lbs × 6 and 8 reps')
    expect(t.now).toBe('180 lbs × 7 and 9 reps')
    expect(nextTarget([s(toKg(135), 8)]).sets[0].weightKg).toBe(toKg(135))
  })
  it('moves the pin by 5, 10 or your own step', () => {
    expect(fromKg(stepWeight(toKg(100), 1, 'PIN_LOADED'))).toBe(105)
    lbs(10)
    expect(fromKg(stepWeight(toKg(100), 1, 'CABLE'))).toBe(110)
    lbs(15)
    expect(fromKg(stepWeight(toKg(100), 1, 'CABLE'))).toBe(115)
  })
})

describe('the pin step in kg', () => {
  it('only moves machines and cables', () => {
    kg(5)
    expect(nextTarget([s(40, 12)], { equipment: 'PIN_LOADED' }).headline).toBe('Go up to 45 kg')
    expect(nextTarget([s(40, 12)], { equipment: 'CABLE' }).headline).toBe('Go up to 45 kg')
    expect(nextTarget([s(40, 12)], { equipment: 'PLATE_LOADED' }).headline).toBe('Go up to 42.5 kg')
    expect(nextTarget([s(40, 12)]).headline).toBe('Go up to 42.5 kg')
  })
  it('takes any step, from any weight on the stack', () => {
    kg(4.5)
    expect(stepWeight(9, 1, 'CABLE')).toBe(13.5)
    expect(stepWeight(11.3, 1, 'CABLE')).toBeCloseTo(15.8)
    kg(7)
    expect(stepWeight(5, -1, 'CABLE')).toBe(0)
  })
  it('snaps a weight logged in pounds to a kg one', () => {
    kg()
    expect(stepWeight(61.23, 1, 'BARBELL')).toBe(62.5)
    expect(stepWeight(61.23, -1, 'BARBELL')).toBe(57.5)
  })
  it('swaps with the usual pound steps and converts the rest', () => {
    expect(PIN_STEPS.kg.map((x) => convertPinStep(x, 'lbs'))).toEqual(PIN_STEPS.lbs)
    expect(PIN_STEPS.lbs.map((x) => convertPinStep(x, 'kg'))).toEqual(PIN_STEPS.kg)
    expect(convertPinStep(7, 'lbs')).toBe(15.5)
    expect(convertPinStep(15.5, 'kg')).toBe(7)
  })
  it('moving down a pin as advised is a hold, whatever the step', () => {
    const last = s(25, 5), now = s(20, 8)
    expect(judgeTopV3(last, now, null, false)).toBe('DOWN')
    expect(judgeTopV4(last, now, null, false, 5)).toBe('SAME')
    expect(judgeTopV4(last, now, null, false)).toBe('DOWN')
  })
})

describe('steps and sleep on Today', () => {
  it('wait for a watch', () => {
    expect(watchConnected(undefined)).toBe(false)
    expect(watchConnected({ hasKey: true, lastNight: null, keyLastUsedAt: null })).toBe(false)
    expect(watchConnected({ lastNight: '2026-12-22' })).toBe(true)
    expect(watchConnected({ lastNight: null, keyLastUsedAt: '2026-12-22T09:00:00Z' })).toBe(true)
    expect(watchConnected(null, true)).toBe(true)
  })
})
