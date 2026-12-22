import { useEffect, useState } from 'react'
import { usePrefs } from '../store'
import { useFigure } from '../lib/figure'

const SRC = (name) => `${import.meta.env.BASE_URL}figures/${name}.webp`
const HOLD_MS = 5000

const LAYER = 'absolute inset-0 h-[284px] w-[150px]'

function Side({ sex, side, tones }) {
  return ['upper', 'lower'].map((half) => (
    <img key={half} src={SRC(`${sex}-${side}-${half}-${tones[half]}`)} alt="" draggable="false"
      onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} onLoad={(e) => { e.currentTarget.style.visibility = '' }}
      className={`${LAYER} ${tones[half] === 'red' ? 'fig-needs' : ''}`} />
  ))
}

const SAYS = { green: 'all sets done', red: 'behind', plain: 'in progress' }

/**
 * The athlete on a platform. Every 5 seconds a scan line sweeps top to bottom and
 * reveals the other side (front, then back). Each half is its natural colour, green when its
 * sets for the week are done, or red and pulsing when it is behind the other half.
 */
export default function BodyFigure({ upperPct, lowerPct, tones }) {
  const sex = useFigure()
  const [step, setStep] = useState(0) // even: front, odd: back
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined
    const id = setInterval(() => setStep((n) => n + 1), HOLD_MS)
    return () => clearInterval(id)
  }, [])
  const showing = step % 2 === 0 ? 'front' : 'back'
  // The new side is uncovered exactly where the old one is covered: their outlines differ, so the
  // old side must never stay behind the new one. Both stay mounted, so nothing reloads or blinks.
  const layer = (side) => (step === 0 ? (side === showing ? '' : 'fig-off') : side === showing ? 'fig-wipe' : 'fig-unwipe')
  return (
    <div className="relative h-[300px] w-[150px] shrink-0"
      role="img" aria-label={`${sex === 'female' ? 'Female' : 'Male'} figure, ${showing} view: upper body ${upperPct}% of sets, ${SAYS[tones.upper]}; lower body ${lowerPct}%, ${SAYS[tones.lower]}`}>
      <div aria-hidden="true" className={`absolute inset-x-[-10px] top-2.5 bottom-5 rounded-full ${tones.upper === 'green' && tones.lower === 'green' ? 'bg-[radial-gradient(closest-side,rgb(76_208_125/0.22),transparent)]' : 'bg-[radial-gradient(closest-side,rgb(150_150_160/0.14),transparent)]'}`} />
      <svg aria-hidden="true" width="150" height="24" viewBox="0 0 150 24" className="absolute bottom-0 left-0">
        <ellipse cx="75" cy="12" rx="52" ry="8" fill="none" stroke="var(--color-line)" strokeWidth="1.5" />
        <ellipse className="fig-ring" cx="75" cy="12" rx="52" ry="8" fill="none" stroke="var(--color-up)" strokeWidth="1.5" strokeDasharray="22 140" />
      </svg>
      <div aria-hidden="true" className="absolute top-0 left-0 h-[284px] w-[150px]">
        {['front', 'back'].map((side) => (
          <div key={side} className={`absolute inset-0 ${layer(side)}`}><Side sex={sex} side={side} tones={tones} /></div>
        ))}
        <div key={`s${step}`} className="fig-scan pointer-events-none absolute inset-x-0 top-0 h-10 bg-[linear-gradient(transparent,rgb(245_245_247/0.16)_85%,rgb(245_245_247/0.9))]" />
      </div>
    </div>
  )
}

export function FigureToggle() {
  const sex = useFigure()
  const setFigure = usePrefs((s) => s.setFigure)
  return (
    <div role="radiogroup" aria-label="Body figure" className="inline-grid grid-cols-2 gap-0.5 rounded-lg bg-chalk p-0.5">
      {[['male', 'Male'], ['female', 'Female']].map(([id, label]) => (
        <button key={id} type="button" role="radio" aria-checked={sex === id} onClick={() => setFigure(id)}
          className={`press h-7 rounded-md px-3 text-xs font-semibold ${sex === id ? 'bg-panel text-ink shadow-sm' : 'text-mute'}`}>{label}</button>
      ))}
    </div>
  )
}
