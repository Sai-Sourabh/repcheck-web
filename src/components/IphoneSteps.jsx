import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { copyText } from '../lib/copyText'
import { iphoneGuide } from '../lib/getApp'

const Glyph = ({ children }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)
const Dots = () => <Glyph><circle cx="5" cy="12" r="1.3" fill="currentColor" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /><circle cx="19" cy="12" r="1.3" fill="currentColor" /></Glyph>
const Lines = () => <Glyph><path d="M5 8h14M5 12.2h14M5 16.4h9" /></Glyph>
const Share = () => <Glyph><path d="M8 9.5H6.5A1.5 1.5 0 0 0 5 11v8.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V11a1.5 1.5 0 0 0-1.5-1.5H16M12 14.5V3M8.5 6.2 12 3l3.5 3.2" /></Glyph>
const Plus = () => <Glyph><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8.5v7M8.5 12h7" /></Glyph>
const Link = () => <Glyph><path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1" /></Glyph>
const Compass = () => <Glyph><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></Glyph>
const Close = () => <Glyph><path d="M6 6l12 12M18 6 6 18" /></Glyph>
const App = () => <img src="/icon-192.png" alt="" width="44" height="44" />

// Checked in Safari itself on iOS 18.6 and 27.2.
const SHARE = {
  page: [Lines, <>Tap the <b>three lines</b> left of the address, then <b>Share</b></>],
  menu: [Dots, <>Tap <b>•••</b> by the address bar, then <b>Share</b></>],
  share: [Share, <>Tap <b>Share</b> at the bottom of the screen</>],
}

/** How to put RepCheck on an iPhone home screen. In any browser but Safari, the first thing it says is to go there. */
export default function IphoneSteps({ onClose, guide = iphoneGuide(navigator.userAgent) }) {
  const elsewhere = guide === 'elsewhere'
  const [copied, setCopied] = useState(null)
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const copy = () => copyText(location.origin).then(setCopied)
  const add = guide === 'page' ? <>Tap <b>View More</b>, <b>Add to Home Screen</b>, then <b>Add</b></> : <>Scroll down to <b>Add to Home Screen</b>, then <b>Add</b></>
  const steps = elsewhere
    ? [[Link, <>Copy the link</>], [Compass, <>Open <b>Safari</b> and paste it</>], [App, <>Tap <b>Add</b> again</>]]
    : [SHARE[guide], [Plus, add], [App, <>Open it from your home screen and <b>sign up there</b></>]]
  return createPortal(
    <div className="auth-sheet" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <section role="dialog" aria-modal="true" aria-labelledby="iphone-steps" className="auth-card auth-sheet-card auth-steps">
        <header>
          <h2 id="iphone-steps">{elsewhere ? 'Open RepCheck in Safari' : 'Add RepCheck to your iPhone'}</h2>
          <button type="button" aria-label="Close" onClick={onClose}><Close /></button>
        </header>
        {elsewhere && <p>You add it to your home screen from there.</p>}
        <ol>
          {steps.map(([Icon, text], i) => <li key={i}><span className={Icon === App ? 'app' : undefined}><Icon /></span><span>{text}</span></li>)}
        </ol>
        {elsewhere
          ? <button type="button" className="auth-go" onClick={copy} aria-live="polite">{copied ? 'Copied. Now open Safari' : 'Copy link'}</button>
          : (
            // A page opened inside another app can pass for Safari, but has no Add to Home Screen.
            <div className="auth-other">
              <p aria-live="polite">{copied ? <>Now paste it in the <b>Safari app</b>.</> : <>Don&apos;t see it? Paste the link in the <b>Safari app</b>.</>}</p>
              <button type="button" onClick={copy}>{copied ? 'Copied' : 'Copy link'}</button>
            </div>
          )}
        {copied === false && <p className="auth-link">{location.host}</p>}
      </section>
    </div>,
    document.querySelector('.auth') || document.body,
  )
}
