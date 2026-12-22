import { describe, expect, it } from 'vitest'
import { weeksOf } from './DateSheet'

describe('weeksOf', () => {
  it('covers the month in whole weeks, Monday first', () => {
    const dec = weeksOf('2026-12-01') // 1 Dec 2026 is a Tuesday
    expect(dec[0][0]).toBe('2026-11-30')
    expect(dec.at(-1).at(-1)).toBe('2027-01-03')
    expect(dec).toHaveLength(5)
    expect(weeksOf('2026-08-01')).toHaveLength(6) // starts on a Saturday
    expect(weeksOf('2027-02-01')).toHaveLength(4) // Monday to Sunday exactly
  })
  it('has every day of every month once', () => {
    for (let m = 1; m <= 12; m++) {
      const key = `2028-${String(m).padStart(2, '0')}`
      const days = weeksOf(`${key}-01`).flat().filter((d) => d.startsWith(key))
      expect(days).toHaveLength(new Date(2028, m, 0).getDate())
      expect(new Set(days).size).toBe(days.length)
    }
  })
})
