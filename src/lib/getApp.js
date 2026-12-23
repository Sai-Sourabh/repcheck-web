/** What to offer someone who opened RepCheck in a browser: the Android app, the iPhone home screen, or nothing. */
export function appOffer({ native, standalone, ua }) {
  if (native || standalone) return null // already in the app, or opened from the home screen
  if (/android/i.test(ua)) return 'android'
  if (/iphone|ipod/i.test(ua)) return 'iphone'
  return null // a computer can't install it
}

const INSIDE = [[/LinkedInApp/i, 'LinkedIn'], [/Instagram/i, 'Instagram'], [/FBAN|FBAV/i, 'Facebook'], [/WhatsApp/i, 'WhatsApp'], [/Twitter/i, 'X'], [/Snapchat/i, 'Snapchat']]

/**
 * How to add it on this iPhone. Apple has no install button, and every browser hides Share somewhere else.
 * how: 'menu' (Safari since iOS 26: behind the three dots), 'share' (older Safari), 'browser' (Chrome and others),
 * 'inside' (a page opened inside LinkedIn and the like, which can't add anything).
 */
export function iphoneGuide(ua) {
  const app = INSIDE.find(([pattern]) => pattern.test(ua))?.[1]
  if (app || !/Safari\//i.test(ua)) return { how: 'inside', app: app || 'This app' }
  if (/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|Brave/i.test(ua)) return { how: 'browser' }
  return { how: Number(/Version\/(\d+)/.exec(ua)?.[1]) >= 26 ? 'menu' : 'share' }
}
