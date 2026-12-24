import { useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { spring } from '../lib/spring'

const project = (v, d = 0.998) => (v / 1000) * d / (1 - d)
// Open sheets, bottom one first: only the first moves the page, only the last answers Escape.
const stack = []
export const springSheetOpen = () => stack.length > 0
const rubber = (over, dim, c = 0.55) => (over * dim * c) / (dim + c * Math.abs(over))

/**
 * Bottom sheet that rises from the bottom while the page sinks back.
 * Drag it down to close: it follows the finger 1:1 and keeps the release speed.
 * children can be a function of close(), for a tap that picks and then lets the sheet slide away.
 */
export default function SpringSheet({ open, onClose, label, glass = false, children }) {
  const sheet = useRef(null), scrim = useRef(null)
  const state = useRef({ y: 0, h: 0, anim: null, drag: null })
  const page = () => document.getElementById('page-root')

  const apply = (y) => {
    const s = state.current; s.y = y
    const p = Math.max(0, Math.min(1, 1 - y / (s.h || 1)))
    if (sheet.current) sheet.current.style.transform = `translateY(${y < 0 ? -rubber(-y, s.h) : y}px)`
    if (scrim.current) scrim.current.style.opacity = String(p)
    const root = page()
    if (root && s.base) {
      root.style.transform = p > 0.001 ? `scale(${1 - 0.05 * p}) translateY(${p * 8}px)` : ''
      root.style.borderRadius = p > 0.001 ? `${p * 18}px` : ''
      root.style.overflow = p > 0.001 ? 'hidden' : ''
    }
  }
  const go = (to, velocity = 0, damping = 1, done) => {
    const s = state.current
    s.anim?.stop()
    s.anim = spring({ from: s.y, to, velocity, response: 0.35, damping, onUpdate: apply, onDone: done })
  }

  useLayoutEffect(() => {
    if (!open || !sheet.current) return
    const s = state.current
    s.base = stack.length === 0
    stack.push(s)
    s.h = sheet.current.offsetHeight
    apply(s.h)
    go(0)
    const root = page(); if (root) root.style.transformOrigin = '50% 0'
    return () => { stack.splice(stack.indexOf(s), 1) }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return
    const key = (e) => { if (e.key === 'Escape' && stack.at(-1) === state.current) close() }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { state.current.anim?.stop(); apply(state.current.h || 1e9) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const close = (velocity = 0) => {
    const s = state.current
    s.h = Math.max(s.h, sheet.current?.offsetHeight || 0) // it may have grown since it opened
    go(s.h, velocity, velocity ? 0.85 : 1, onClose)
  }

  const down = (e) => {
    if (e.target.closest('a,button,input,select')) return
    const s = state.current
    s.anim?.stop()
    s.drag = { start: e.clientY, from: s.y, pts: [[e.clientY, performance.now()]] }
    sheet.current.setPointerCapture(e.pointerId)
  }
  const move = (e) => {
    const d = state.current.drag; if (!d) return
    d.pts.push([e.clientY, performance.now()]); if (d.pts.length > 6) d.pts.shift()
    apply(d.from + e.clientY - d.start)
  }
  const up = () => {
    const s = state.current, d = s.drag; if (!d) return
    s.drag = null
    const [[p0, t0], [p1, t1]] = [d.pts[0], d.pts[d.pts.length - 1]]
    const v = t1 > t0 ? ((p1 - p0) / (t1 - t0)) * 1000 : 0
    if (s.y + project(v) > s.h * 0.5) close(v)
    else go(0, v, 0.85)
  }

  if (!open) return null
  return createPortal(
    // React events cross portals: without this, dragging a sheet opened from another sheet would drag both.
    <div className="fixed inset-0 z-50" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
      <div ref={scrim} className="absolute inset-0 bg-backdrop opacity-0" onClick={() => close()} />
      <section ref={sheet} role="dialog" aria-modal="true" aria-label={label}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        className={`absolute inset-x-0 bottom-0 mx-auto max-h-[88dvh] w-full max-w-[560px] touch-none overflow-y-auto rounded-t-[28px] ${glass ? 'material border-t border-white/10' : 'bg-panel'} px-5 pt-2.5 pb-[max(24px,env(safe-area-inset-bottom))] shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.5)]`}
        style={{ transform: 'translateY(100%)' }}>
        <div className="mx-auto mb-4 h-[5px] w-10 rounded-full bg-hint/60" />
        {typeof children === 'function' ? children(() => close()) : children}
      </section>
    </div>,
    document.body,
  )
}
