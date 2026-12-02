import { describe, expect, it } from 'vitest'
import { EXERCISES } from './seed'
import { byMuscle, defaultTarget, focusLabel, focusOf, inferFocus, matchesFocus, normalizeFocus, presetDays } from './splits'

const names = (focus) => EXERCISES.filter((e) => matchesFocus(e, focus)).map((e) => e.name)

describe('split presets', () => {
  it('PPL days show only their movement', () => {
    const [push, pull, legs] = presetDays('PPL')
    expect(names(push.focus)).toContain('Barbell Bench Press')
    expect(names(push.focus)).toContain('Dumbbell Lateral Raise')
    expect(names(push.focus)).toContain('Triceps Pushdown')
    expect(names(push.focus)).not.toContain('Barbell Row')
    expect(names(pull.focus)).toEqual(expect.arrayContaining(['Deadlift', 'Lat Pulldown', 'Face Pull', 'Hammer Curl']))
    expect(names(pull.focus)).not.toContain('Overhead Press')
    expect(names(legs.focus)).toEqual(expect.arrayContaining(['Back Squat', 'Romanian Deadlift', 'Hip Thrust', 'Standing Calf Raise']))
    expect(names(legs.focus)).not.toContain('Barbell Bench Press')
  })

  it("Sai's split has four days with the right muscles", () => {
    const days = presetDays('Chest-Tri / Back-Bi / Shoulders-Legs')
    expect(days.map((d) => d.name)).toEqual(['Chest & Triceps', 'Back & Biceps', 'Shoulders & Quads', 'Shoulders & Hamstrings'])
    const chestTri = names(days[0].focus)
    expect(chestTri).toContain('Incline Dumbbell Press')
    expect(chestTri).toContain('Skull Crusher')
    expect(chestTri).not.toContain('Overhead Press')
    const shQuads = names(days[2].focus)
    expect(shQuads).toEqual(expect.arrayContaining(['Overhead Press', 'Leg Extension', 'Hack Squat']))
    expect(shQuads).not.toContain('Lying Leg Curl')
    expect(names(days[3].focus)).toEqual(expect.arrayContaining(['Lying Leg Curl', 'Romanian Deadlift', 'Cable Lateral Raise']))
  })

  it('custom days start unfiltered and presets come back fresh', () => {
    expect(presetDays('Custom')[0].focus).toEqual([])
    expect(names([]).length).toBe(EXERCISES.length)
    const a = presetDays('PPL')
    a[0].focus.push('ABS')
    expect(presetDays('PPL')[0].focus).toEqual(['PUSH'])
  })
})

describe('focus helpers', () => {
  it('guesses focus from older day names', () => {
    expect(inferFocus('Push A')).toEqual(['PUSH'])
    expect(inferFocus('Chest & Tri')).toEqual(['CHEST', 'TRICEPS'])
    expect(inferFocus('Back + Bis')).toEqual(['BACK', 'BICEPS'])
    expect(inferFocus('Shoulders / Hams')).toEqual(['SHOULDERS', 'HAMSTRINGS'])
    expect(inferFocus('Upper')).toEqual(['CHEST', 'BACK', 'SHOULDERS', 'BICEPS', 'TRICEPS'])
    expect(inferFocus('Lower')).toEqual(['LEGS'])
    expect(inferFocus('Day 1')).toEqual([])
    expect(inferFocus('Biking')).toEqual([])
    expect(focusOf({ name: 'Legs', focus: [] })).toEqual(['LEGS'])
    expect(focusOf({ name: 'Legs', focus: ['QUADS'] })).toEqual(['QUADS'])
  })

  it('labels, sorts, defaults and normalises', () => {
    expect(focusLabel(['PUSH'])).toBe('Push')
    expect(focusLabel(['CHEST', 'TRICEPS'])).toBe('Chest & Triceps')
    expect(focusLabel(['BACK', 'BICEPS', 'ABS'])).toBe('Back, Biceps & Abs')
    expect(focusLabel([])).toBe('All muscles')
    const sorted = EXERCISES.filter((e) => matchesFocus(e, ['PUSH'])).sort(byMuscle)
    expect(sorted[0].muscleGroup).toBe('CHEST')
    expect(sorted.at(-1).muscleGroup).toBe('TRICEPS')
    expect(defaultTarget(EXERCISES.find((e) => e.name === 'Barbell Bench Press'))).toEqual({ targetSets: 3, targetReps: 8 })
    expect(defaultTarget(EXERCISES.find((e) => e.name === 'Cable Fly'))).toEqual({ targetSets: 3, targetReps: 12 })
    expect(normalizeFocus(['push', ' quads', 'QUADS', 'neck'])).toEqual(['PUSH', 'QUADS'])
  })
})

describe('blocks, short names and starter sets', async () => {
  const { muscleOrder, shortName, starterPicks } = await import('./splits')
  const { STARTERS, CATALOG } = await import('./catalog')
  const byName = (n) => EXERCISES.find((e) => e.name === n)

  it('orders push blocks chest, triceps, shoulders', () => {
    expect(muscleOrder(['PUSH']).slice(0, 3)).toEqual(['CHEST', 'TRICEPS', 'SHOULDERS'])
    expect(muscleOrder(['SHOULDERS', 'QUADS']).slice(0, 2)).toEqual(['SHOULDERS', 'QUADS'])
  })

  it('drops the equipment word under an equipment heading', () => {
    expect(shortName(byName('Plate-Loaded Horizontal Chest Press'))).toBe('Horizontal Chest Press')
    expect(shortName(byName('Smith Machine Bench Press'))).toBe('Bench Press')
    expect(shortName(byName('Machine Preacher Curl'))).toBe('Preacher Curl')
    expect(shortName(byName('Hammer Curl'))).toBe('Hammer Curl')
  })

  it('every starter exists and each split day gets a sensible starter set', () => {
    const names = CATALOG.map((c) => c[0])
    for (const list of Object.values(STARTERS)) for (const n of list) expect(names).toContain(n)
    const push = starterPicks(EXERCISES, ['PUSH'], STARTERS).map((e) => e.name)
    expect(push).toEqual(['Barbell Bench Press', 'Incline Dumbbell Press', 'Rope Pushdown', 'Overhead Cable Extension', 'Seated Dumbbell Press', 'Dumbbell Lateral Raise'])
    const pull = starterPicks(EXERCISES, ['PULL'], STARTERS).map((e) => e.name)
    expect(pull).toContain('Face Pull')
    expect(pull).not.toContain('Seated Dumbbell Press')
    expect(starterPicks(EXERCISES, ['SHOULDERS', 'HAMSTRINGS'], STARTERS)).toHaveLength(6)
  })

  it('renamed lifts keep their old id', () => {
    expect(byName('Pin-Loaded Vertical Chest Press').id).toBe('ex-machine-chest-press')
  })
})
