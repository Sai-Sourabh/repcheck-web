import { describe, expect, it } from 'vitest'
import { EXERCISES } from './seed'
import { canUnilateral, gripsFor, gripsToday, isUnilateral, lastByVariant, sidesOf, variantKey, variantLabel } from './variants'

const ex = (name) => EXERCISES.find((e) => e.name === name)

describe('grips', () => {
  it('shows on two-handed cable pulldowns and rows only', () => {
    expect(EXERCISES.filter((e) => gripsFor(e).length).map((e) => e.name))
      .toEqual(['Lat Pulldown', 'Close Grip Lat Pulldown', 'Seated Cable Row', 'Wide Grip Cable Row'])
    expect(gripsFor(ex('Lat Pulldown')).map(([, n]) => n))
      .toEqual(['Bar close', 'Bar regular', 'Bar wide', 'MAG close', 'MAG regular', 'MAG wide'])
    expect(gripsFor(ex('Close Grip Lat Pulldown')).map(([id]) => id)).toEqual(['BAR_CLOSE', 'MAG_CLOSE'])
  })
  it('uses the pick, then the same set last time, then the set above', () => {
    const pull = ex('Lat Pulldown')
    const previous = { sets: [{ grip: 'BAR_WIDE' }, { grip: 'MAG_CLOSE' }] }
    expect(gripsToday({ sets: [{}, {}, {}] }, pull, previous)).toEqual(['BAR_WIDE', 'MAG_CLOSE', 'MAG_CLOSE'])
    expect(gripsToday({ sets: [{ grip: 'MAG_WIDE' }, {}, {}] }, pull, previous)).toEqual(['MAG_WIDE', 'MAG_CLOSE', 'MAG_CLOSE'])
    expect(gripsToday({ sets: [{ grip: 'BAR_CLOSE' }, {}] }, pull, { sets: [{ grip: null }, { grip: null }] })).toEqual(['BAR_CLOSE', 'BAR_CLOSE'])
    expect(gripsToday({ sets: [{}] }, pull, undefined)).toEqual([null])
    expect(gripsToday({ unilateral: true, sets: [{ grip: 'BAR_WIDE' }] }, pull, previous)).toEqual([null])
    expect(gripsToday({ sets: [{ grip: 'BAR_WIDE' }] }, ex('Barbell Row'), null)).toEqual([null])
  })
})

describe('one side at a time', () => {
  it('is offered where one side can work alone', () => {
    for (const name of ['Dumbbell Curl', 'Cable Lateral Raise', 'Leg Extension', 'Leg Press', 'Lat Pulldown', 'Seated Cable Row', 'Plate-Loaded Shoulder Press', 'Dumbbell Bench Press', 'Triceps Cable Kickback'])
      expect(canUnilateral(ex(name)), name).toBe(true)
    for (const name of ['Barbell Curl', 'Pull Up', 'Bulgarian Split Squat', 'Single Arm Cable Row', 'Goblet Squat', 'Pin-Loaded Adductor Machine', 'Hack Squat', 'Smith Machine Row', 'Cable Kickback', 'Cable Crunch'])
      expect(canUnilateral(ex(name)), name).toBe(false)
  })
  it('covers custom machine, kettlebell and band exercises', () => {
    for (const equipment of ['MACHINE', 'KETTLEBELL', 'BAND']) expect(canUnilateral({ name: 'My press', equipment })).toBe(true)
    expect(canUnilateral({ name: 'My press', equipment: 'SMITH' })).toBe(false)
  })
  it('stays on if last time was one side, until switched', () => {
    const curl = ex('Dumbbell Curl'), last = { sets: [{ unilateral: true }] }
    expect(isUnilateral({}, curl, last)).toBe(true)
    expect(isUnilateral({ unilateral: false }, curl, last)).toBe(false)
    expect(isUnilateral({}, curl, undefined)).toBe(false)
  })
  it('counts both sides on cables and machines, not dumbbells', () => {
    expect([sidesOf(true, 'CABLE'), sidesOf(true, 'DUMBBELL'), sidesOf(false, 'CABLE')]).toEqual([2, 1, 1])
  })
})

describe('variants', () => {
  it('labels and keys', () => {
    expect(variantLabel({ grip: 'MAG_CLOSE' })).toBe('MAG close')
    expect(variantLabel({ unilateral: true })).toBe('Unilateral')
    expect(variantLabel({})).toBe(null)
  })
  it('groups the last session when an older server sends no variants', () => {
    const map = lastByVariant({ sessionDate: '2026-12-01', sets: [{ grip: 'BAR_WIDE', reps: 1 }, { reps: 2 }, { grip: 'BAR_WIDE', reps: 3 }] })
    expect(map.get(variantKey({ grip: 'BAR_WIDE' })).sets.map((s) => s.reps)).toEqual([1, 3])
    expect(map.get(variantKey({})).sets).toHaveLength(1)
  })
})
