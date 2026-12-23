import { describe, expect, it } from 'vitest'
import { BIG_THREE, changeText, missingLifts, pickLift, setLabel, trendValues } from './trend'

const lift = (exerciseName, sessionDate = '2026-12-01') => ({ exerciseId: exerciseName, exerciseName, sessionDate })
const [bench, squat, pullup] = BIG_THREE

describe('home page trends', () => {
  it('picks the main lift, then any variant, skipping look-alikes', () => {
    const lifts = [lift('Dumbbell Bench Press'), lift('Close Grip Bench Press', '2026-12-05'), lift('Barbell Bench Press', '2026-11-01')]
    expect(pickLift(lifts, bench).exerciseName).toBe('Barbell Bench Press')
    expect(pickLift([lift('Close Grip Bench Press'), lift('Incline Dumbbell Press')], bench)).toBeNull()
    expect(pickLift([lift('Bulgarian Split Squat'), lift('Pendulum Squat')], squat).exerciseName).toBe('Pendulum Squat')
    expect(pickLift([lift('Chin Up')], pullup).exerciseName).toBe('Chin Up')
  })

  it('knows which of the big three are missing, and another lift can fill the slot', () => {
    const lifts = [lift('Barbell Bench Press'), lift('Hack Squat'), lift('Lat Pulldown')]
    expect(missingLifts(lifts).map((g) => g.title)).toEqual(['Pull-ups'])
    expect(missingLifts(lifts, { pullup: 'Lat Pulldown' })).toEqual([])
    expect(missingLifts(lifts, { pullup: 'deleted' }).map((g) => g.title)).toEqual(['Pull-ups'])
  })

  it('says what changed in kg, then reps', () => {
    const p = (bestWeightKg, bestReps) => ({ bestWeightKg, bestReps })
    expect(changeText(p(82.5, 6), p(80, 8))).toBe('+2.5 kg, −2 reps vs last time')
    expect(changeText(p(82.5, 8), p(80, 6))).toBe('+2.5 kg vs last time')
    expect(changeText(p(75, 6), p(80, 6))).toBe('−5 kg vs last time')
    expect(changeText(p(80, 7), p(80, 6))).toBe('+1 rep vs last time')
    expect(changeText(p(0, 10), p(0, 12))).toBe('−2 reps vs last time')
    expect(changeText(p(80, 6), p(80, 6))).toBe('Same as last time')
    expect(changeText(p(80, 6), undefined)).toBe('First time logged')
    expect(setLabel(p(0, 12))).toBe('BW × 12')
    expect(setLabel(p(80, 6))).toBe('80 kg × 6')
    expect(trendValues([p(0, 8), p(0, 10)])).toEqual([8, 10])
    expect(trendValues([p(0, 8), p(5, 8)])).toEqual([0, 5])
  })
})
