import { useEffect } from 'react'
import { usePrefs } from '../store'

const systemMode = () => (window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark')

/** The colour mode in use: the saved choice, else the phone's setting. */
export function useColorMode() {
  const saved = usePrefs((s) => s.colorMode)
  return saved ?? systemMode()
}

/** Keeps <html data-theme> and the browser chrome colour in sync with dark / light mode. */
export function useApplyTheme() {
  const mode = useColorMode()
  useEffect(() => {
    const root = document.documentElement
    if (mode === 'light') root.dataset.theme = 'light'
    else delete root.dataset.theme
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', mode === 'light' ? '#F1F1EF' : '#121212')
  }, [mode])
}

const Sun = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
)
const Moon = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
  </svg>
)

/** Round button that flips between dark and light mode. */
export default function ModeToggle({ className = '' }) {
  const mode = useColorMode()
  const setColorMode = usePrefs((s) => s.setColorMode)
  const next = mode === 'light' ? 'dark' : 'light'
  return (
    <button type="button" onClick={() => setColorMode(next)} aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`}
      className={`press grid h-10 w-10 place-items-center rounded-full bg-panel text-ink ${className}`}>
      {mode === 'light' ? <Moon /> : <Sun />}
    </button>
  )
}
