import { useEffect, useRef } from 'react'
import { create } from 'zustand'
import { spring } from '../lib/spring'
import { usePrefs } from '../store'

// Swallowtail pennant: the notch on the right makes it read as a flag, not a button.
const PENNANT = 'polygon(0 0, 100% 0, calc(100% - 16px) 50%, 100% 100%, 0 100%)'

// ------------------------------------------------------------ pop-up flag

export const useFlag = create((set) => ({
  text: null, key: 0,
  show: (text) => { if (usePrefs.getState().flags === false) return; set((s) => ({ text, key: s.key + 1 })) },
  hide: () => set({ text: null }),
}))

/** Drops a flag from the top of the screen, holds it, then raises it back the way it came. */
export function FlagHost() {
  const { text, key, hide } = useFlag()
  const ref = useRef(null)
  const anim = useRef(null)
  const y = useRef(-140)

  const move = (to, done, damping = 1) => {
    anim.current?.stop()
    anim.current = spring({ from: y.current, to, response: 0.4, damping, onDone: done,
      onUpdate: (v) => { y.current = v; if (ref.current) ref.current.style.transform = `translate(-50%, ${v}px)` } })
  }
  useEffect(() => {
    if (!text) return
    if (navigator.vibrate) navigator.vibrate(30)
    move(0, null, 0.8)
    const t = setTimeout(() => move(-140, hide), 2400)
    return () => clearTimeout(t)
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!text) return null
  return (
    <button type="button" ref={ref} onClick={() => move(-140, hide)} role="status" aria-live="polite"
      style={{ transform: 'translate(-50%, -140px)', clipPath: PENNANT }}
      className="fixed top-[max(14px,env(safe-area-inset-top))] left-1/2 z-[60] flex items-center gap-3 bg-solid py-3.5 pr-12 pl-4 text-left text-on-solid shadow-2xl">
      <span aria-hidden="true" className="h-7 w-[3px] rounded-full bg-on-solid/60" />
      <span className="text-[19px] leading-tight font-bold tracking-tight whitespace-nowrap">{text}</span>
    </button>
  )
}

// ------------------------------------------------------------ lines

/** The flag line for the set about to start. */
export const setLine = (kind) => (kind === 'last' ? 'Last set. Clean good reps only.' : 'Clean good reps only.')
