import { describe, expect, it } from 'vitest'
import { deltHead, recommendShouldersV2, recommendV2 } from './math'

const CHEST = [8, 16, 22]
describe('recommendV2', () => {
  it('keeps volume when lifts rise', () => expect(recommendV2(CHEST, 12, 2.5, null).action).toBe('MAINTAIN'))
  it('adds 1-2 sets when flat with room', () => {
    expect(recommendV2(CHEST, 12, 0, null).suggestedSets).toBe(13)
    expect(recommendV2(CHEST, 15, 0, null).suggestedSets).toBe(17)
  })
  it('treats a small dip as noise', () => expect(recommendV2(CHEST, 18, -2, null).action).not.toBe('DELOAD'))
  it('deloads on a real drop at high volume', () => expect(recommendV2(CHEST, 18, -4, null)).toMatchObject({ action: 'DELOAD', suggestedSets: 11 }))
})

describe('shoulders per delt head', () => {
  it('does not deload 33 shoulder sets spread across heads', () => {
    expect(recommendShouldersV2(33, { FRONT: 12, SIDE: 12, REAR: 9 }, 2, null)).toMatchObject({ action: 'MAINTAIN', suggestedSets: 33 })
  })
  it('deloads when one head is overloaded', () => {
    const r = recommendShouldersV2(44, { FRONT: 6, SIDE: 30, REAR: 8 }, 0, null)
    expect(r.action).toBe('DELOAD'); expect(r.reason).toContain('side delts')
  })
  it('asks for a few sets for a neglected head', () => {
    expect(recommendShouldersV2(16, { FRONT: 10, SIDE: 0, REAR: 6 }, 0, null)).toMatchObject({ action: 'INCREASE', suggestedSets: 19 })
  })
  it('names heads from exercises', () => {
    expect(deltHead('Cable Lateral Raise')).toBe('SIDE')
    expect(deltHead('Face Pull')).toBe('REAR')
    expect(deltHead('Pin-Loaded Shoulder Press')).toBe('FRONT')
  })
})
