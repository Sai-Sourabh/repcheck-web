import './blade.css'

const TONE = { UP: 'up', DOWN: 'down', SAME: 'same' }
const LABEL = { UP: 'Up', DOWN: 'Down', SAME: 'Same' }
const COLOUR = { UP: 'var(--color-up)', DOWN: 'var(--color-down)', SAME: 'var(--color-same)' }

/**
 * A neon tube, the same size everywhere. Green: light flows up through it (you beat last time).
 * Red: light flows down (you slipped). Amber: it glows steadily (you held).
 */
export default function Blade({ direction, pct, text, size = 'md', compact = false }) {
  const value = text ?? (pct != null ? `${Math.abs(pct).toLocaleString('en-US', { maximumFractionDigits: 1 })}%` : '')
  const big = size === 'lg'
  return (
    <span className={`inline-flex shrink-0 items-center ${compact ? 'gap-1.5' : 'gap-2'}`} role="img"
      aria-label={`${LABEL[direction]}${value ? `, ${value}` : ''}`}>
      <span className={`neon neon-${TONE[direction]}`} aria-hidden="true" />
      {value && <span className={`num font-bold ${big ? 'text-lg' : 'text-[15px]'}`} style={{ color: COLOUR[direction] }}>{value}</span>}
    </span>
  )
}
