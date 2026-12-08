import { useEffect, useRef } from 'react'
import { create } from 'zustand'
import { spring } from '../lib/spring'
import { usePrefs } from '../store'

// Swallowtail pennant: the notch on the right makes it read as a flag, not a button.
const PENNANT = 'polygon(0 0, 100% 0, calc(100% - 16px) 50%, 100% 100%, 0 100%)'

/** Home-screen pennant. Unfurls from the left once when the page opens. */
export function Pennant({ children }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current; if (!el) return
    const s = spring({ from: 0, to: 1, response: 0.55, damping: 0.9, onUpdate: (v) => { el.style.transform = `scaleX(${Math.max(0, v)})` } })
    return () => s.stop()
  }, [children])
  return (
    <div ref={ref} style={{ clipPath: PENNANT, transformOrigin: '0 50%', transform: 'scaleX(0)' }}
      className="inline-flex items-center gap-2.5 bg-solid py-2.5 pr-10 pl-3.5 text-on-solid">
      <span aria-hidden="true" className="h-5 w-[3px] rounded-full bg-on-solid/60" />
      <span className="text-[17px] font-bold tracking-tight">{children}</span>
    </div>
  )
}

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

const pick = (list, seed) => list[Math.abs(seed) % list.length]
const daySeed = () => Math.floor(Date.now() / 86400000)

export const SET_LINES = ['Make every rep count.', 'Clean reps only.', 'Control the weight.', 'Full range. Every rep.', 'Own this set.']
export const FIRST_SET_LINES = ['Clean reps only.', 'Warm up. Then go to work.']
export const LAST_SET_LINES = ['Last set. Leave nothing.', 'Last set. Make it the best one.']
export const HOME_LINES = ['Train hard or go home.', 'Beat last time.', 'Show up. Add a rep.', 'Small wins, every week.', 'No easy sets today.', 'Earn the plate.']

/** Home-screen line for today, matched to what today is. */
export function homeLine(next) {
  if (next?.status === 'rest') return 'Rest is part of the plan.'
  if (next?.status === 'done') return 'Good work. Recover well.'
  if (next && /leg|quad|hamstring|glute|lower/i.test(next.day?.name || '')) return 'Never skip leg day.'
  return pick(HOME_LINES, daySeed())
}

let counter = 0
export const setLine = (kind) => pick(kind === 'last' ? LAST_SET_LINES : kind === 'first' ? FIRST_SET_LINES : SET_LINES, counter++ + daySeed())
