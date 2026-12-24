/** What to offer someone who opened RepCheck in a browser: the Android app, the iPhone home screen, or nothing. */
export function appOffer({ native, standalone, ua }) {
  if (native || standalone) return null // already in the app, or opened from the home screen
  if (/android/i.test(ua)) return 'android'
  if (/iphone|ipod/i.test(ua)) return 'iphone'
  return null // a computer can't install it
}

// Chrome, the Google app and the browsers inside other apps don't give a Safari version. These do, but aren't Safari.
const NOT_SAFARI = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|YaBrowser|DuckDuckGo|Brave|LinkedInApp|Instagram|FBAN|FBAV|WhatsApp|Twitter|Snapchat/i

/**
 * How to add it on this iPhone. Apple has no install button, so it is always done from Safari: one path to explain.
 * 'page' (Safari since iOS 27: Share is behind the page menu, left of the address), 'menu' (iOS 26: behind the three
 * dots, right of it), 'share' (older Safari), or 'elsewhere' (not Safari: the link has to go there first).
 */
export function iphoneGuide(ua) {
  const version = Number(/Version\/(\d+)/.exec(ua)?.[1])
  if (!version || !/Safari\//i.test(ua) || NOT_SAFARI.test(ua)) return 'elsewhere'
  return version >= 27 ? 'page' : version >= 26 ? 'menu' : 'share'
}
