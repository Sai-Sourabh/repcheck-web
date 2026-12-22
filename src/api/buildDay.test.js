import { describe, expect, it } from 'vitest'
import { CATALOG } from './catalog'
import { ALL_KIT, KIT, MAX_EXERCISES, REGIONS, buildDay, buildMinutes, buildName, builderChoice, builderOn, targetText } from './buildDay'

const exercises = CATALOG.map(([name, muscleGroup, secondary, equipment, category], i) => ({
  id: i + 1, name, muscleGroup, secondaryMuscles: secondary ? secondary.split(',') : [], equipment, category,
}))
const keys = REGIONS.map((r) => r.key)
const names = (regions, kit = ALL_KIT, swaps) => buildDay({ regions, kit, exercises, swaps }).map((e) => e.name)
const id = (name) => exercises.find((e) => e.name === name).id

describe('buildDay', () => {
  it('works for every mix of muscles and equipment', () => {
    for (let r = 1; r < 2 ** keys.length; r++) {
      const regions = keys.filter((_, i) => (r >> i) & 1)
      for (let k = 0; k < 2 ** ALL_KIT.length; k++) {
        const kit = ALL_KIT.filter((_, i) => (k >> i) & 1)
        const day = buildDay({ regions, kit, exercises })
        expect(day.length).toBeGreaterThan(0)
        expect(day.length).toBeLessThanOrEqual(MAX_EXERCISES)
        expect(new Set(day.map((e) => e.exerciseId)).size).toBe(day.length)
        for (const e of day) expect(e.equipment === 'BODYWEIGHT' || kit.includes(e.equipment)).toBe(true)
        // every muscle asked for gets something
        for (const region of regions) expect(day.some((e) => e.slot.startsWith(region))).toBe(true)
      }
    }
  })

  it('uses only exercises the app has', () => {
    const known = new Set(CATALOG.map((c) => c[0]))
    const all = new Set()
    for (const region of keys) for (const kit of [ALL_KIT, ...ALL_KIT.map((k) => [k]), []]) for (const e of buildDay({ regions: [region], kit, exercises })) for (const o of e.options) all.add(o.name)
    for (const name of all) expect(known.has(name)).toBe(true)
    expect(all.size).toBeGreaterThan(70)
  })

  it('goes machines, Smith, dumbbells, kettlebells, barbell, then bodyweight', () => {
    expect(names(['chest'])[0]).toBe('Pin-Loaded Vertical Chest Press')
    expect(names(['chest'], ['PLATE_LOADED', 'SMITH', 'DUMBBELL'])[0]).toBe('Plate-Loaded Vertical Chest Press')
    expect(names(['chest'], ['SMITH', 'DUMBBELL', 'BARBELL'])[0]).toBe('Smith Machine Bench Press')
    expect(names(['chest'], ['DUMBBELL', 'BARBELL'])[0]).toBe('Dumbbell Bench Press')
    expect(names(['chest'], ['BARBELL'])[0]).toBe('Barbell Bench Press')
    expect(names(['chest'], [])[0]).toBe('Push Up')
  })

  it('spreads six exercises over the muscles picked', () => {
    expect(names(['chest', 'back', 'legs'])).toEqual(['Pin-Loaded Vertical Chest Press', 'Pec Deck', 'Lat Pulldown', 'Pin-Loaded Seated Row', 'Seated Leg Press', 'Seated Leg Curl'])
    expect(names(keys)).toHaveLength(6)
    expect(names(['chest', 'back', 'legs', 'arms'])).toHaveLength(6)
    expect(names(['chest', 'back', 'legs', 'arms']).filter((n) => /Curl|Triceps/.test(n))).toEqual(['Seated Leg Curl', 'Pin-Loaded Biceps Curl', 'Pin-Loaded Triceps Extension'])
  })

  it('trains glutes on a legs day', () => expect(names(['legs'])).toContain('Plate-Loaded Hip Thrust'))

  it('swaps within the same movement and never repeats an exercise', () => {
    const day = buildDay({ regions: ['chest'], kit: ALL_KIT, exercises, swaps: { chest0: id('Dumbbell Bench Press') } })
    expect(day[0].name).toBe('Dumbbell Bench Press')
    const legs = buildDay({ regions: ['legs'], kit: [], exercises, swaps: { legs1: id('Glute Bridge') } })
    expect(legs.filter((e) => e.name === 'Glute Bridge')).toHaveLength(1)
    for (const e of legs) for (const other of legs) if (e !== other) expect(e.options.map((o) => o.id)).not.toContain(other.exerciseId)
  })

  it('ignores a swap the gym no longer has', () =>
    expect(names(['chest'], ['DUMBBELL'], { chest0: id('Pin-Loaded Vertical Chest Press') })[0]).toBe('Dumbbell Bench Press'))

  it('holds a plank for time and counts the rest', () => {
    const day = buildDay({ regions: ['abs'], kit: ALL_KIT, exercises })
    expect(day.map((e) => [e.name, targetText(e)])).toEqual([['Ab Crunch Machine', '3 × 12'], ['Hanging Leg Raise', '3 × 12'], ['Plank', '3 × 30 s']])
    expect(targetText(buildDay({ regions: ['chest'], kit: ALL_KIT, exercises })[0])).toBe('3 × 8')
  })

  it('works before the server has the new exercises', () => {
    const old = exercises.filter((e) => e.equipment !== 'KETTLEBELL')
    expect(buildDay({ regions: ['chest'], kit: ['KETTLEBELL'], exercises: old })[0].name).toBe('Push Up')
    expect(buildDay({ regions: ['chest'], kit: ALL_KIT, exercises: undefined })).toEqual([])
  })

  it('names the workout and guesses its length', () => {
    expect(buildName(['legs'])).toBe('Legs')
    expect(buildName(['arms', 'chest'])).toBe('Chest and arms')
    expect(buildName(['legs', 'back', 'chest'])).toBe('Chest, back and legs')
    expect(buildMinutes(6)).toBe(40)
  })

  it('lists equipment once', () => expect(new Set(KIT.flatMap((g) => g.items.map((i) => i[0]))).size).toBe(7))
})

describe('when Build a workout shows', () => {
  const plan = [{ id: 1 }]
  it('is on until the first plan is saved', () => {
    expect(builderOn(null, [])).toBe(true)
    expect(builderOn(undefined, undefined)).toBe(true)
    expect(builderOn(null, plan)).toBe(false)
  })
  it('comes back if every plan is deleted', () => expect(builderOn(null, [])).toBe(true))
  it('keeps what the lifter chose', () => {
    const on = builderChoice(true, plan), off = builderChoice(false, [])
    expect(builderOn(on, plan)).toBe(true)
    expect(builderOn(off, [])).toBe(false)
  })
  it('switching off and back on before a plan still turns off with the first plan', () => {
    expect(builderChoice(true, [])).toBeNull()
    expect(builderOn(builderChoice(true, []), plan)).toBe(false)
  })
})
