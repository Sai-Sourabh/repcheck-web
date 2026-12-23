import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Appearance, BigThreePref, BuilderPref, FigurePref, Goals, Weights } from './Settings'
import { WatchSyncPanel } from '../pages/Sleep'

/** Hamburger button that slides in the settings drawer from the right. */
export default function SettingsDrawer() {
  const [open, setOpen] = useState(false)
  const panel = useRef(null)
  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    panel.current?.focus()
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  return (
    <>
      <button type="button" aria-label="Open settings" aria-expanded={open} onClick={() => setOpen(true)}
        className="press flex h-11 w-11 items-center justify-center rounded-xl bg-panel text-ink ring-1 ring-line">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
      </button>
      {createPortal(
        <div className={`fixed inset-0 z-50 ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
          <div onClick={() => setOpen(false)} className={`absolute inset-0 bg-backdrop transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`} />
          <aside ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Settings" inert={!open}
            className={`absolute inset-y-0 right-0 flex w-[min(92vw,420px)] flex-col gap-4 overflow-y-auto bg-chalk px-4 pt-[calc(env(safe-area-inset-top)+16px)] pb-[calc(env(safe-area-inset-bottom)+24px)] outline-none transition-transform duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none ${open ? 'translate-x-0 shadow-2xl' : 'translate-x-full'}`}>
            <div className="flex items-center justify-between">
              <h2 className="text-[26px] font-bold tracking-tight">Settings</h2>
              <button type="button" aria-label="Close settings" onClick={() => setOpen(false)}
                className="press flex h-11 w-11 items-center justify-center rounded-xl bg-panel text-ink ring-1 ring-line">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>
            <Appearance />
            <Weights />
            <BigThreePref />
            <Goals />
            <BuilderPref />
            <FigurePref />
            <WatchSyncPanel apple={false} />
          </aside>
        </div>,
        document.body,
      )}
    </>
  )
}
