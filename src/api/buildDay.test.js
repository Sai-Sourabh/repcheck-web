import { describe, expect, it } from 'vitest'
import { CATALOG } from './catalog'
import { ALL_KIT, KIT, MAX_EXERCISES, REGIONS, SLOTS, buildDay, buildMinutes, buildName, builderChoice, builderOn, targetText } from './buildDay'

const exercises = CATALOG.map(([name, muscleGroup, secondary, equipment, category], i) => ({
  id: i + 1, name, muscleGroup, secondaryMuscles: secondary ? secondary.split(',') : [], equipment, category,
}))
const keys = REGIONS.map((r) => r.key)
const names = (regions, kit = ALL_KIT, swaps) => buildDay({ regions, kit, exercises, swaps }).map((e) => e.name)
const equipment = (e) => exercises.find((x) => x.id === e.exerciseId).equipment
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
        for (const e of day) expect(equipment(e) === 'BODYWEIGHT' || kit.includes(equipment(e))).toBe(true)
        // every muscle asked for gets something
        for (const region of regions) expect(day.some((e) => e.slot.startsWith(region))).toBe(true)
      }
    }
  })

  it('finds every exercise it names in the library', () => {
    const known = new Set(CATALOG.map((c) => c[0]))
    for (const [label, ...means] of Object.values(SLOTS).flat(2)) for (const name of means.length ? means : [label]) expect(known.has(name), name).toBe(true)
  })

  it('uses everyday names', () => {
    const labels = [...new Set(Object.values(SLOTS).flat(2).map((c) => c[0]))]
    for (const label of labels) expect(label).not.toMatch(/loaded|vertical|horizontal|smith machine|single/i)
    // a name always means the same thing inside one movement
    for (const slot of Object.values(SLOTS).flat()) expect(new Set(slot.map((c) => c[0])).size).toBe(slot.length)
  })

  it('offers the common biceps curls', () => {
    expect(buildDay({ regions: ['arms'], kit: ALL_KIT, exercises })[0].options).toEqual(['Cable Curl', 'Barbell Curl', 'Dumbbell Curl', 'Preacher Curl'])
    expect(names(['arms'])).toEqual(['Cable Curl', 'Triceps Pushdown', 'Hammer Curl', 'Overhead Triceps Extension'])
  })

  it('presses go machines, Smith, dumbbells, barbell, then bodyweight', () => {
    expect(buildDay({ regions: ['chest'], kit: ALL_KIT, exercises })[0].options).toEqual(['Chest Press Machine', 'Smith Bench Press', 'Dumbbell Bench Press', 'Barbell Bench Press', 'Push Up', 'Bodyweight Dip', 'Weighted Dip'])
    expect(names(['chest'], ['PLATE_LOADED', 'SMITH', 'DUMBBELL'])[0]).toBe('Chest Press Machine')
    expect(names(['chest'], ['SMITH', 'DUMBBELL', 'BARBELL'])[0]).toBe('Smith Bench Press')
    expect(names(['chest'], ['DUMBBELL', 'BARBELL'])[0]).toBe('Dumbbell Bench Press')
    expect(names(['chest'], ['BARBELL'])[0]).toBe('Barbell Bench Press')
    expect(names(['chest'], [])[0]).toBe('Push Up')
  })

  it('offers bodyweight and weighted dips for chest, logged apart', () => {
    const press = (pick) => buildDay({ regions: ['chest'], kit: ALL_KIT, exercises, swaps: { chest0: pick } })[0]
    expect(press('Bodyweight Dip')).toMatchObject({ name: 'Bodyweight Dip', exerciseId: id('Chest Dip'), muscleGroup: 'CHEST' })
    expect(press('Weighted Dip')).toMatchObject({ name: 'Weighted Dip', exerciseId: id('Weighted Chest Dip'), muscleGroup: 'CHEST' })
  })

  it('offers kettlebell copies of dumbbell lifts only without dumbbells', () => {
    expect(names(['chest'], ['KETTLEBELL'])[0]).toBe('Kettlebell Floor Press')
    expect(buildDay({ regions: ['chest'], kit: ['KETTLEBELL', 'DUMBBELL'], exercises })[0].options).toEqual(['Dumbbell Bench Press', 'Push Up', 'Bodyweight Dip', 'Weighted Dip'])
  })

  it('logs the version of a machine the lifter already uses, latest first', () => {
    const press = (lifts, kit = ALL_KIT) => buildDay({ regions: ['chest'], kit, exercises, lifts })[0]
    const horizontal = { exerciseId: id('Plate-Loaded Horizontal Chest Press') }, vertical = { exerciseId: id('Plate-Loaded Vertical Chest Press') }
    expect(press([]).exerciseId).toBe(id('Pin-Loaded Vertical Chest Press'))
    expect(press([horizontal, vertical])).toMatchObject({ name: 'Chest Press Machine', exerciseId: horizontal.exerciseId })
    expect(press([horizontal], ['PIN_LOADED']).exerciseId).toBe(id('Pin-Loaded Vertical Chest Press'))
  })

  it('spreads six exercises over the muscles picked', () => {
    expect(names(['chest', 'legs', 'shoulders'])).toEqual(['Chest Press Machine', 'Pec Deck', 'Leg Press', 'Leg Curl', 'Shoulder Press Machine', 'Dumbbell Lateral Raise'])
    expect(names(keys)).toHaveLength(6)
    expect(names(['chest', 'back', 'arms', 'shoulders'])).toEqual(['Chest Press Machine', 'Row Machine', 'Lat Pulldown', 'Cable Curl', 'Triceps Pushdown', 'Shoulder Press Machine'])
  })

  describe('arms follow what they are trained with', () => {
    const count = (regions, kit) => {
      const day = buildDay({ regions, kit, exercises })
      return ['BICEPS', 'TRICEPS'].map((m) => day.filter((e) => e.muscleGroup === m).length)
    }
    it('chest and arms: two triceps, one biceps', () => {
      expect(names(['chest', 'arms'])).toEqual(['Chest Press Machine', 'Pec Deck', 'Incline Press Machine', 'Triceps Pushdown', 'Overhead Triceps Extension', 'Cable Curl'])
      expect(count(['arms', 'chest'], ALL_KIT)).toEqual([1, 2])
    })
    it('back and arms: four for the back, two curls, no triceps', () => {
      expect(names(['back', 'arms'])).toEqual(['Upper Back Row', 'Row Machine', 'Lat Pulldown', 'Back Extension', 'Cable Curl', 'Hammer Curl'])
    })
    it('holds whatever the gym has', () => {
      for (let k = 0; k < 2 ** ALL_KIT.length; k++) {
        const kit = ALL_KIT.filter((_, i) => (k >> i) & 1)
        const [bi, tri] = count(['chest', 'arms'], kit)
        expect(tri, kit.join()).toBe(2)
        expect(bi, kit.join()).toBeLessThan(2)
        const [bi2, tri2] = count(['back', 'arms'], kit)
        expect(tri2, kit.join()).toBe(0)
        if (['CABLE', 'DUMBBELL', 'BARBELL'].some((x) => kit.includes(x))) expect(bi2, kit.join()).toBe(2)
      }
    })
    it('arms alone, or with chest and back, stay even', () => {
      expect(count(['arms'], ALL_KIT)).toEqual([2, 2])
      expect(count(['chest', 'back', 'arms', 'shoulders'], ALL_KIT)).toEqual([1, 1])
    })
  })

  describe('back is always four exercises', () => {
    const FOUR = ['Upper Back Row', 'Row Machine', 'Lat Pulldown', 'Back Extension']
    const backOf = (regions, kit) => buildDay({ regions, kit, exercises }).filter((e) => e.slot.startsWith('back'))
    it('an upper back row and a T-bar row are one movement: a swap, never both', () => {
      const [upper, ...rest] = buildDay({ regions: ['back'], kit: ALL_KIT, exercises })
      expect(upper.options.slice(0, 2)).toEqual(['Upper Back Row', 'T-Bar Row'])
      for (const e of rest) expect(e.options).not.toContain('T-Bar Row')
      expect(buildDay({ regions: ['back'], kit: ALL_KIT, exercises, swaps: { back0: 'T-Bar Row' } }).map((e) => e.name)).toEqual(['T-Bar Row', 'Row Machine', 'Lat Pulldown', 'Back Extension'])
    })
    it('upper back, a horizontal pull, a vertical pull and the lower back', () => {
      expect(names(['back'])).toEqual(FOUR)
      expect(names(['back', 'chest'])).toEqual(['Chest Press Machine', 'Pec Deck', ...FOUR])
      expect(names(['back', 'legs'])).toEqual([...FOUR, 'Leg Press', 'Leg Curl'])
    })
    it('for up to three muscles, whatever the gym has', () => {
      for (let r = 1; r < 2 ** keys.length; r++) {
        const regions = keys.filter((_, i) => (r >> i) & 1)
        if (!regions.includes('back') || regions.length > 3) continue
        for (let k = 0; k < 2 ** ALL_KIT.length; k++) {
          const kit = ALL_KIT.filter((_, i) => (k >> i) & 1), back = backOf(regions, kit)
          expect(back.map((e) => e.slot), `${regions} ${kit}`).toEqual(['back0', 'back1', 'back2', 'back3'])
          expect(['Lat Pulldown', 'Assisted Pull Up', 'Pull Up']).toContain(back[2].name)
          expect(back[3].name).toBe('Back Extension')
        }
      }
    })
    it('shares the six places out with four muscles or more, a pull and a row first', () =>
      expect(backOf(['chest', 'back', 'legs', 'shoulders'], ALL_KIT).map((e) => e.name)).toContain('Lat Pulldown'))
    it('offers a third pull up only when there is nothing to row', () => {
      expect(buildDay({ regions: ['back'], kit: ALL_KIT, exercises })[1].options).not.toContain('Neutral Grip Pull Up')
      expect(names(['back'], [])).toEqual(['Inverted Row', 'Neutral Grip Pull Up', 'Pull Up', 'Back Extension'])
      expect(names(['back', 'arms'], [])).toEqual(['Inverted Row', 'Neutral Grip Pull Up', 'Pull Up', 'Back Extension', 'Chin Up'])
    })
  })

  it('trains glutes on a legs day', () => expect(names(['legs'])).toContain('Hip Thrust Machine'))

  it('swaps within the same movement and never repeats an exercise', () => {
    expect(names(['chest'], ALL_KIT, { chest0: 'Dumbbell Bench Press' })[0]).toBe('Dumbbell Bench Press')
    const legs = buildDay({ regions: ['legs'], kit: [], exercises, swaps: { legs1: 'Glute Bridge' } })
    expect(legs.filter((e) => e.name === 'Glute Bridge')).toHaveLength(1)
    for (const e of legs) for (const other of legs) if (e !== other) expect(e.options).not.toContain(other.name)
  })

  it('ignores a swap the gym no longer has', () =>
    expect(names(['chest'], ['DUMBBELL'], { chest0: 'Chest Press Machine' })[0]).toBe('Dumbbell Bench Press'))

  it('holds a plank for time and counts the rest', () => {
    const day = buildDay({ regions: ['abs'], kit: ALL_KIT, exercises })
    expect(day.map((e) => [e.name, targetText(e)])).toEqual([['Ab Crunch Machine', '3 × 12'], ['Hanging Leg Raise', '3 × 12'], ['Plank', '3 × 30 s']])
    expect(targetText(buildDay({ regions: ['chest'], kit: ALL_KIT, exercises })[0])).toBe('3 × 8')
    // big lifts 8, small lifts 12, whatever they are done with
    expect(buildDay({ regions: ['shoulders'], kit: ALL_KIT, exercises }).map(targetText)).toEqual(['3 × 8', '3 × 12', '3 × 12'])
    expect(targetText(buildDay({ regions: ['arms'], kit: ['BARBELL'], exercises })[0])).toBe('3 × 12')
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
    expect(buildName(['chest', 'back', 'arms', 'shoulders'])).toBe('Upper body')
    expect(buildName(['chest', 'back', 'arms', 'legs'])).toBe('Full body')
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
