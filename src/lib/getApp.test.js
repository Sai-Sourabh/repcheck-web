import { describe, expect, it } from 'vitest'
import { appOffer, iphoneGuide } from './getApp'

const S24 = 'Mozilla/5.0 (Linux; Android 16; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
const LAPTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36'

describe('appOffer', () => {
  it('offers the download on Android and the home screen on iPhone', () => {
    expect(appOffer({ ua: S24 })).toBe('android')
    expect(appOffer({ ua: IPHONE })).toBe('iphone')
  })
  it('offers nothing on a computer', () => expect(appOffer({ ua: LAPTOP })).toBeNull())
  it('offers nothing inside the app or from the home screen', () => {
    expect(appOffer({ ua: S24, native: true })).toBeNull()
    expect(appOffer({ ua: IPHONE, standalone: true })).toBeNull()
  })
})

describe('iphoneGuide', () => {
  const ios = (rest) => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${rest}`
  it('follows where Safari keeps Share', () => {
    expect(iphoneGuide(ios('Version/26.1 Mobile/15E148 Safari/604.1'))).toBe('menu')
    expect(iphoneGuide(ios('Version/27.0 Mobile/15E148 Safari/604.1'))).toBe('page')
    expect(iphoneGuide(ios('Version/27.2 Mobile/15E148 Safari/604.1'))).toBe('page')
    expect(iphoneGuide(IPHONE)).toBe('share')
  })
  it('sends every other browser, and links opened inside an app, to Safari', () => {
    for (const rest of [
      'CriOS/147.0.7000.0 Mobile/15E148 Safari/604.1', 'FxiOS/140.0 Mobile/15E148 Safari/605.1.15',
      'Version/18.0 EdgiOS/140.0.0.0 Mobile/15E148 Safari/605.1.15', 'Version/18.0 Mobile/15E148 DuckDuckGo/7 Safari/605.1.15',
      'GSA/380.0 Mobile/15E148 Safari/604.1', 'Mobile/22H20 [LinkedInApp]/9.31', 'Mobile/22H20 Instagram 400.0.0', 'Mobile/22H20',
    ]) expect(iphoneGuide(ios(rest)), rest).toBe('elsewhere')
  })
})
