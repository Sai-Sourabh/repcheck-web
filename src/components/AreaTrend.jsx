/** Ink line with a soft fill; the last point is a dot coloured by the trend. Stretches to its box. */
export default function AreaTrend({ values, direction = 'SAME', className = 'h-16' }) {
  if (!values || values.length < 2) return <div className={className} />
  const mx = Math.max(...values), mn = Math.min(...values), W = 300, H = 100, pad = 8
  const pts = values.map((v, i) => [i * W / (values.length - 1), H - pad - ((v - mn) / ((mx - mn) || 1)) * (H - pad * 2)])
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
  const [lx, ly] = pts[pts.length - 1]
  const tone = direction === 'UP' ? 'bg-up' : direction === 'DOWN' ? 'bg-down' : direction === 'SAME' ? 'bg-same' : 'bg-ink'
  return (
    <div className={`relative ${className}`} aria-hidden="true">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible text-ink">
        <path d={`${line} L${W} ${H} L0 ${H} Z`} fill="currentColor" opacity="0.08" />
        <path d={line} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <span className={`absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-panel ${tone}`}
        style={{ left: `${(lx / W) * 100}%`, top: `${(ly / H) * 100}%` }} />
    </div>
  )
}
