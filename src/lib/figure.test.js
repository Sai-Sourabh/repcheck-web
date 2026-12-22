import { describe, expect, it } from 'vitest'
import { figureFor } from './figure'

describe('figureFor', () => {
  it('follows the gender, with the male figure for non-binary and unknown', () => {
    expect(figureFor('FEMALE', null)).toBe('female')
    expect(figureFor('MALE', null)).toBe('male')
    expect(figureFor('NON_BINARY', null)).toBe('male')
    expect(figureFor(null, null)).toBe('male')
    expect(figureFor(undefined, undefined)).toBe('male')
  })
  it('lets the Settings choice win', () => {
    expect(figureFor('NON_BINARY', 'female')).toBe('female')
    expect(figureFor('FEMALE', 'male')).toBe('male')
  })
})
