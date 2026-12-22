/** What to offer someone who opened RepCheck in a browser: the Android app, the iPhone home screen, or nothing. */
export function appOffer({ native, standalone, ua }) {
  if (native || standalone) return null // already in the app, or opened from the home screen
  if (/android/i.test(ua)) return 'android'
  if (/iphone|ipod/i.test(ua)) return 'iphone'
  return null // a computer can't install it
}
