import { useEffect, useRef, useState } from 'react'
import './blade.css'

const COLOUR = { UP: 'var(--color-up)', DOWN: 'var(--color-down)', SAME: 'var(--color-same)' }
const LABEL = { UP: 'Up', DOWN: 'Down', SAME: 'Same' }

/**
 * A glowing blade from a hilt: green when you beat last time, red when you slipped,
 * amber when you held. The longer the blade, the bigger the change. It lights up
 * when it scrolls into view.
 */
export default function Blade({ direction, pct, text, size = 'md', compact = false }) {
  const ref = useRef(null)
  const [lit, setLit] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') { setLit(true); return undefined }
    const io = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setLit(true); io.disconnect() } }, { threshold: 0.6 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const big = size === 'lg'
  const h = big ? 18 : 14
  const hilt = big ? 22 : 17
  const max = compact ? 22 : big ? 84 : 58
  const amount = compact ? 1 : pct != null ? Math.min(30, Math.abs(pct)) / 30 : 0.55
  const blade = compact ? max : direction === 'SAME' ? (big ? 26 : 18) : Math.round((big ? 22 : 16) + amount * (max - (big ? 22 : 16)))
  const w = hilt + blade + 6
  const colour = COLOUR[direction]
  const value = text ?? (pct != null ? `${Math.abs(pct).toLocaleString('en-US', { maximumFractionDigits: 1 })}%` : '')

  return (
    <span ref={ref} className={`blade inline-flex shrink-0 items-center ${compact ? 'gap-1' : 'gap-2'} ${lit ? 'is-lit' : ''}`}
      aria-label={`${LABEL[direction]}${value ? `, ${value}` : ''}`} role="img">
      <svg width={w} height={h + 8} viewBox={`0 0 ${w} ${h + 8}`} aria-hidden="true" className="overflow-visible">
        {/* blade: soft glow, coloured body, white-hot core */}
        <g className="blade-beam" style={{ transformOrigin: `${hilt}px 50%`, color: colour }}>
          <rect className="blade-glow" x={hilt - 2} y={4} width={blade + 4} height={h} rx={h / 2} fill="currentColor" />
          <rect x={hilt} y={4 + h * 0.2} width={blade} height={h * 0.6} rx={h * 0.3} fill="currentColor" />
          <rect x={hilt} y={4 + h * 0.36} width={blade - 2} height={h * 0.28} rx={h * 0.14} fill="#fff" opacity="0.92" />
        </g>
        {/* hilt with grip ridges and an emitter */}
        <rect x={0} y={4 + h * 0.18} width={hilt - 2} height={h * 0.64} rx={2} fill="var(--color-hint)" />
        <rect x={hilt - 4} y={4 + h * 0.08} width={4} height={h * 0.84} rx={1} fill="var(--color-mute)" />
        {[0.25, 0.45, 0.65].map((f) => <rect key={f} x={(hilt - 4) * f} y={4 + h * 0.18} width={1.6} height={h * 0.64} fill="var(--color-chalk)" opacity=".7" />)}
      </svg>
      {value && <span className={`num font-bold ${big ? 'text-lg' : 'text-[15px]'}`} style={{ color: colour }}>{value}</span>}
    </span>
  )
}
