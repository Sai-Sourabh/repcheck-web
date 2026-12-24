import { useEffect, useRef, useState } from 'react'

/**
 * Shown on an exercise when you went lighter than last time but did more reps:
 * you adjusted to the day. Tap for a plain-language explanation.
 */
export default function AutoregTag() {
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const away = (e) => { if (!root.current?.contains(e.target)) setOpen(false) }
    const esc = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc) }
  }, [open])
  return (
    <span ref={root} className="relative inline-block">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="saber-tag press">
        Autoregulation
        <span className="saber" aria-hidden="true" />
      </button>
      {open && (
        <span role="tooltip" className="saber-tip">
          <b>Autoregulation</b> means adjusting to how you feel today. On a tired day you lift a bit lighter and do more reps, so you still train hard without forcing it. It's a normal part of training, not a step back.
        </span>
      )}
    </span>
  )
}
