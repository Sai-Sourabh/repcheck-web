import './blade.css'

const TONE = { UP: 'up', DOWN: 'down', HOLD: 'same' }
const LABEL = { UP: 'New best', DOWN: 'Down', HOLD: 'No new best for a while' }
const COLOUR = { UP: 'var(--color-up)', DOWN: 'var(--color-down)', HOLD: 'var(--color-same)' }

/**
 * A neon tube, the same size everywhere. Green: light flows up through it (a new best).
 * Red: light flows down (down two sessions in a row). Amber: it glows steadily (no new best for a while).
 * A normal day has no tube.
 */
export default function Blade({ direction, text: value = '', size = 'md', compact = false }) {
  const big = size === 'lg'
  return (
    <span className={`inline-flex shrink-0 items-center ${compact ? 'gap-1.5' : 'gap-2'}`} role="img"
      aria-label={`${LABEL[direction]}${value ? `, ${value}` : ''}`}>
      <span className={`neon neon-${TONE[direction]}`} aria-hidden="true" />
      {value && <span className={`num font-bold ${big ? 'text-lg' : 'text-[15px]'}`} style={{ color: COLOUR[direction] }}>{value}</span>}
    </span>
  )
}
