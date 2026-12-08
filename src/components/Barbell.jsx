import { useEffect, useRef } from 'react'
import { spring } from '../lib/spring'

// Loaded like a real bar: the heaviest plates go on first, smaller ones towards the end of the sleeve.
const SIZES = [148, 148, 128, 108, 88, 70, 56]
// Competition plate colours, heaviest first: 25 kg red, 20 blue, 15 yellow, 10 green, 5 white, 2.5 black.
const COLOURS = ['#d93a32', '#d93a32', '#2f6fd6', '#e8b62c', '#2f9e5b', '#e9e9e6', '#3a3a3d']

/** The week as a barbell: one pair of plates per workout, outlines for the ones still to come. */
export default function Barbell({ done, goal }) {
  const total = Math.max(1, Math.min(7, goal))
  const loaded = Math.min(done, total)
  const barRef = useRef(null)
  const lastRef = useRef([])
  const w = total > 5 ? 24 : 30
  const gap = 3

  // The latest plate slides onto the sleeve and the bar dips under the weight.
  useEffect(() => {
    if (loaded === 0) return
    const springs = lastRef.current.map((el, i) => el && spring({
      from: (i === 0 ? -1 : 1) * 150, to: 0, response: 0.45,
      onUpdate: (v) => el.setAttribute('transform', `translate(${v} 0)`),
    }))
    const bar = barRef.current
    const dip = spring({ from: 0, to: 0, velocity: 40 + SIZES[loaded - 1] * 0.5, response: 0.5, damping: 0.6,
      onUpdate: (v) => bar?.setAttribute('transform', `translate(0 ${v})`) })
    return () => { springs.forEach((s) => s?.stop()); dip.stop() }
  }, [loaded])

  const plates = []
  for (let i = 0; i < total; i++) {
    const h = SIZES[i], y = 85 - h / 2, on = i < loaded, latest = i === loaded - 1
    ;['L', 'R'].forEach((side, k) => {
      const x = side === 'L' ? 194 - (i + 1) * (w + gap) : 446 + i * (w + gap)
      plates.push(on
        ? <rect key={side + i} ref={latest ? (el) => { lastRef.current[k] = el } : undefined} x={x} y={y} width={w} height={h} rx={6}
            fill={COLOURS[i]} stroke="var(--color-chalk)" strokeOpacity={0.35} strokeWidth={1.5} />
        : <rect key={side + i} x={x} y={y} width={w} height={h} rx={6} fill="none" stroke="currentColor" strokeOpacity={0.22} strokeWidth={2} strokeDasharray="5 5" />)
    })
  }
  return (
    <svg viewBox="0 0 640 170" className="block h-auto w-full overflow-visible text-ink" role="img"
      aria-label={`${loaded} of ${total} workouts this week`}>
      <g ref={barRef}>
        <rect x={4} y={80} width={632} height={10} rx={4} fill="currentColor" opacity={0.35} />
        <rect x={196} y={72} width={10} height={26} rx={2} fill="currentColor" opacity={0.6} />
        <rect x={434} y={72} width={10} height={26} rx={2} fill="currentColor" opacity={0.6} />
        {plates}
      </g>
    </svg>
  )
}
