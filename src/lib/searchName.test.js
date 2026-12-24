import { describe, expect, it } from 'vitest'
import { CATALOG } from '../api/catalog'
import { searchName } from './searchName'

const find = (typed) => CATALOG.map(([name, , , equipment]) => ({ name, equipment })).filter((e) => searchName(e, typed)).map((e) => e.name)

describe('exercise search', () => {
  it('finds dips however they are typed', () => {
    expect(find('dips')).toEqual(expect.arrayContaining(['Chest Dip', 'Weighted Chest Dip', 'Triceps Dip', 'Bench Dip']))
    expect(find('weighted dips')).toEqual(['Weighted Chest Dip'])
    expect(find('bw dips')).toContain('Chest Dip')
    expect(find('chest dip')).toEqual(['Chest Dip', 'Weighted Chest Dip'])
  })
  it('takes words in any order and with or without hyphens', () => {
    expect(find('press incline smith')).toEqual(['Smith Machine Incline Press'])
    expect(find('t bar row')).toContain('T-Bar Row')
    expect(find('pull ups')).toContain('Pull Up')
    expect(find('abs')).toEqual(['Ab Crunch Machine', 'Plate-Loaded Ab Crunch', 'Ab Wheel Rollout'])
  })
  it('still finds nothing for nonsense', () => expect(find('zzz')).toEqual([]))
  it('finds everything the old search did', () => {
    for (const typed of ['press', 'bench', 'row', 'leg press', 'plate-loaded', 'curl', 'ab ']) {
      const before = CATALOG.map(([name]) => name).filter((n) => n.toLowerCase().includes(typed.trim()))
      expect(find(typed)).toEqual(expect.arrayContaining(before))
    }
  })
})
