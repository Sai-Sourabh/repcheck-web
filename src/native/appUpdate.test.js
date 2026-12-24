import { describe, expect, it, vi } from 'vitest'
vi.mock('./health', () => ({ APK_URL: 'x', NATIVE: false }))
const { buildOfTag, newerBuild } = await import('./appUpdate')

describe('app update', () => {
  it('reads the build from the release tag', () => {
    expect(buildOfTag('android-63')).toBe(63)
    expect(buildOfTag('v1.0')).toBe(0)
  })
  it('offers only a newer build that was not dismissed', () => {
    expect(newerBuild(62, 63)).toBe(63)
    expect(newerBuild(63, 63)).toBe(null)
    expect(newerBuild(62, 63, 63)).toBe(null)
    expect(newerBuild(62, 64, 63)).toBe(64)
    expect(newerBuild(0, 63)).toBe(null)
  })
})
