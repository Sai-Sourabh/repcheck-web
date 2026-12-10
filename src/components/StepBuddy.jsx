import './stepbuddy.css'

/**
 * A stick figure that shows how today's steps are going:
 * slouching under 3k, walking on the way to the goal, sitting back once it's hit.
 */
export function buddyMood(steps, goal) {
  if (steps >= goal) return 'sitting'
  if (steps < 3000) return 'slouching'
  return 'walking'
}

const S = { stroke: 'currentColor', strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' }

function Walking() {
  return (
    <g className="sb-walk">
      <line className="sb-ground" x1="4" y1="94" x2="116" y2="94" {...S} strokeWidth="2" strokeDasharray="6 8" opacity=".45" />
      <g className="sb-bob">
        <circle cx="60" cy="18" r="9" {...S} />
        <line x1="60" y1="27" x2="58" y2="56" {...S} />
        <g className="sb-arm-a" style={{ transformOrigin: '59px 33px' }}><line x1="59" y1="33" x2="59" y2="52" {...S} /></g>
        <g className="sb-arm-b" style={{ transformOrigin: '59px 33px' }}><line x1="59" y1="33" x2="59" y2="52" {...S} /></g>
        <g className="sb-leg-a" style={{ transformOrigin: '58px 56px' }}><polyline points="58,56 58,74 58,92" {...S} /></g>
        <g className="sb-leg-b" style={{ transformOrigin: '58px 56px' }}><polyline points="58,56 58,74 58,92" {...S} /></g>
      </g>
    </g>
  )
}

function Sitting() {
  return (
    <g className="sb-sit">
      {/* bench */}
      <line x1="30" y1="66" x2="92" y2="66" {...S} strokeWidth="5" />
      <line x1="36" y1="66" x2="36" y2="94" {...S} strokeWidth="3" />
      <line x1="86" y1="66" x2="86" y2="94" {...S} strokeWidth="3" />
      <g className="sb-breathe" style={{ transformOrigin: '56px 62px' }}>
        <g className="sb-nod" style={{ transformOrigin: '56px 26px' }}><circle cx="56" cy="17" r="9" {...S} /></g>
        <line x1="56" y1="26" x2="54" y2="60" {...S} />
        {/* one arm resting, one raised with a bottle */}
        <polyline points="55,34 66,48 70,60" {...S} />
        <polyline points="55,34 44,40 40,28" {...S} />
        <rect x="35" y="14" width="9" height="15" rx="3" fill="currentColor" opacity=".9" />
      </g>
      <polyline points="54,60 76,61 78,92" {...S} />
      <polyline points="54,60 72,64 70,92" {...S} />
      <text className="sb-check" x="98" y="30" fontSize="20" fontWeight="700" fill="var(--color-up)">✓</text>
    </g>
  )
}

function Slouching() {
  // shoulders rolled, head hanging, arms dangling; a slow sway and a sigh now and then
  return (
    <g className="sb-slouch">
      <line x1="10" y1="94" x2="110" y2="94" {...S} strokeWidth="2" opacity=".45" />
      <g className="sb-sway" style={{ transformOrigin: '60px 92px' }}>
        <g className="sb-droop" style={{ transformOrigin: '62px 38px' }}><circle cx="72" cy="40" r="9" {...S} /></g>
        <path d="M63 40 Q54 52 56 66" {...S} />
        <polyline points="62,44 70,60 72,74" {...S} />
        <polyline points="60,46 58,62 62,76" {...S} />
        <polyline points="56,66 62,80 60,92" {...S} />
        <polyline points="56,66 50,80 52,92" {...S} />
      </g>
      <text className="sb-sigh" x="86" y="34" fontSize="13" fontWeight="700" fill="currentColor">…</text>
    </g>
  )
}

function Sleeping() {
  return (
    <g className="sb-sleep">
      <line x1="10" y1="90" x2="110" y2="90" {...S} strokeWidth="2" opacity=".45" />
      <g className="sb-breathe-slow" style={{ transformOrigin: '60px 84px' }}>
        <circle cx="20" cy="76" r="9" {...S} />
        <line x1="29" y1="78" x2="64" y2="80" {...S} />
        <polyline points="64,80 82,74 100,80" {...S} />
        <polyline points="64,80 84,82 104,84" {...S} />
        <polyline points="38,79 46,70 58,74" {...S} />
      </g>
      <text className="sb-z sb-z1" x="30" y="56" fontSize="12" fontWeight="700" fill="currentColor">z</text>
      <text className="sb-z sb-z2" x="38" y="46" fontSize="15" fontWeight="700" fill="currentColor">z</text>
      <text className="sb-z sb-z3" x="48" y="34" fontSize="19" fontWeight="700" fill="currentColor">Z</text>
    </g>
  )
}

export default function StepBuddy({ steps, goal, className = 'h-24 w-28' }) {
  const mood = buddyMood(steps, goal)
  const label = mood === 'sitting' ? 'Goal hit, sitting back' : mood === 'slouching' ? 'Slouching, under 3,000 steps' : 'Walking toward the goal'
  return (
    <svg viewBox="0 0 120 100" className={`shrink-0 text-ink ${className}`} role="img" aria-label={label}>
      {mood === 'walking' && <Walking />}
      {mood === 'sitting' && <Sitting />}
      {mood === 'slouching' && <Slouching />}
    </svg>
  )
}

/** The sleeping stick figure, for the sleep card. */
export function SleepBuddy({ className = 'h-20 w-24' }) {
  return (
    <svg viewBox="0 0 120 100" className={`shrink-0 text-ink ${className}`} role="img" aria-label="Asleep">
      <Sleeping />
    </svg>
  )
}
