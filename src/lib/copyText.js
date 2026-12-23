/** Copies text and says whether it worked. Browsers inside other apps often lack the first way, or refuse it. */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch { /* try the old way */ }
  const box = document.createElement('textarea')
  box.value = text
  box.readOnly = true
  box.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px' // smaller text makes an iPhone zoom in
  document.body.append(box)
  try {
    box.select()
    box.setSelectionRange(0, text.length)
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    box.remove()
  }
}
