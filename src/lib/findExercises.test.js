import { describe, expect, it } from 'vitest'
import { CATALOG } from '../api/catalog'
import { findExercises, forMuscle } from './findExercises'

const all = CATALOG.map(([name, muscleGroup, secondary, equipment, category]) => ({ name, muscleGroup, secondaryMuscles: secondary ? secondary.split(',') : [], equipment, category }))
const find = (typed, focus) => findExercises(all, typed, focus).map((r) => r.exercise.name)
const DIPS = ['Chest Dip', 'Weighted Chest Dip', 'Bench Dip', 'Pin-Loaded Seated Dip', 'Plate-Loaded Seated Dip', 'Triceps Dip']

describe('exercise search', () => {
  it('finds every exercise of a kind, one or many', () => {
    expect(find('dip')).toEqual(DIPS)
    expect(find('dips')).toEqual(DIPS)
    for (const [one, many] of [['curl', 'curls'], ['row', 'rows'], ['fly', 'flies'], ['press', 'presses'], ['crunch', 'crunches'], ['pull up', 'pullups']]) expect(find(many), many).toEqual(expect.arrayContaining(find(one).slice(0, 2)))
  })
  it('a muscle finds everything that trains it: mainly first, then also', () => {
    for (const [word, muscle] of [['chest', 'CHEST'], ['back', 'BACK'], ['shoulders', 'SHOULDERS'], ['biceps', 'BICEPS'], ['tricep', 'TRICEPS'], ['quads', 'QUADS'], ['hamstring', 'HAMSTRINGS'], ['glutes', 'GLUTES'], ['calves', 'CALVES'], ['abs', 'ABS']]) {
      const found = findExercises(all, word), names = found.map((r) => r.exercise.name)
      expect(names, word).toEqual(expect.arrayContaining(all.filter((e) => e.muscleGroup === muscle || e.secondaryMuscles.includes(muscle)).map((e) => e.name)))
      const main = all.filter((e) => e.muscleGroup === muscle).length
      expect(found.slice(0, main).every((r) => r.exercise.muscleGroup === muscle), word).toBe(true)
      expect(found.filter((r) => r.also).every((r) => r.exercise.secondaryMuscles.includes(muscle)), word).toBe(true)
    }
  })
  it('equipment finds everything done on it', () => {
    const on = (...kit) => all.filter((e) => kit.includes(e.equipment)).map((e) => e.name).sort()
    expect(find('machine').sort()).toEqual(on('PIN_LOADED', 'PLATE_LOADED', 'SMITH', 'CABLE'))
    expect(find('machines')).toEqual(find('machine'))
    expect(find('cable').sort()).toEqual(on('CABLE'))
    expect(find('dumbbells').sort()).toEqual(on('DUMBBELL'))
    expect(find('bw').sort()).toEqual(on('BODYWEIGHT'))
  })
  it('words narrow each other down, in any order', () => {
    expect(find('chest machine')).toContain('Pec Deck')
    expect(find('chest machine')).not.toContain('Barbell Bench Press')
    expect(find('machine chest')).toEqual(find('chest machine'))
    expect(find('bw dips')).toEqual(['Chest Dip', 'Weighted Chest Dip', 'Bench Dip', 'Triceps Dip'])
    expect(find('weighted dips')).toEqual(['Weighted Chest Dip'])
  })
  it('the exact name comes first', () => {
    for (const [typed, name] of [['back squat', 'Back Squat'], ['leg press', 'Leg Press'], ['pull ups', 'Pull Up'], ['t bar row', 'T-Bar Row'], ['lat pulldown', 'Lat Pulldown'], ['rdl', 'Romanian Deadlift'], ['ohp', 'Overhead Press'], ['hammer', 'Hammer Curl']]) {
      expect(find(typed).slice(0, 2), typed).toContain(name)
    }
    for (const e of all) expect(find(e.name)[0], e.name).toBe(e.name)
  })
  it('forgives one wrong letter, but only when nothing matches as typed', () => {
    expect(find('dumbell')).toEqual(find('dumbbell'))
    expect(find('sholder press')).toEqual(find('shoulder press'))
    expect(find('pulldwon')).toContain('Lat Pulldown')
    expect(find('zzz')).toEqual([])
    expect(find('  ')).toEqual([])
  })
  it("today's muscles come first among equals", () => {
    expect(find('dip', ['TRICEPS'])[0]).toBe('Bench Dip')
    expect(find('machine', ['LEGS'])[0]).toMatch(/Leg|Squat/)
  })
  it('a muscle button lists the same exercises as typing it', () => {
    const chest = forMuscle(all, 'CHEST')
    expect(chest.find((r) => r.exercise.name === 'Triceps Dip').also).toBe(true)
    expect(chest.findIndex((r) => r.also)).toBe(all.filter((e) => e.muscleGroup === 'CHEST').length)
  })
  it('takes your own exercises too', () => {
    expect(findExercises([{ name: 'Zercher Thing', muscleGroup: 'QUADS', equipment: 'BARBELL', custom: true }], 'zercher')).toHaveLength(1)
  })
})
