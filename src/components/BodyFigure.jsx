import { useEffect, useState } from 'react'
import { usePrefs } from '../store'

const SRC = (name) => `${import.meta.env.BASE_URL}figures/${name}.webp`
const HOLD_MS = 5000

function Side({ sex, side, legsBehind }) {
  if (sex === 'female') return <img src={SRC(`female-${side}`)} alt="" draggable="false" className="absolute top-[-8px] left-[9px] h-[300px] w-[132px]" />
  return (
    <>
      <img src={SRC(`male-${side}-upper`)} alt="" draggable="false" className="absolute inset-0 h-[284px] w-[150px]" />
      <img src={SRC(`male-${side}-lower`)} alt="" draggable="false" className={`absolute inset-0 h-[284px] w-[150px] ${legsBehind ? 'fig-needs' : ''}`} />
    </>
  )
}

/**
 * The athlete on a platform. Every 5 seconds a scan line sweeps top to bottom and
 * reveals the other side (front, then back). Legs pulse when they need work.
 */
export default function BodyFigure({ upperPct, lowerPct, legsBehind }) {
  const sex = usePrefs((s) => s.figure || 'male')
  const [step, setStep] = useState(0) // even: front on top, odd: back on top
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined
    const id = setInterval(() => setStep((n) => n + 1), HOLD_MS)
    return () => clearInterval(id)
  }, [])
  const showing = step % 2 === 0 ? 'front' : 'back'
  const under = showing === 'front' ? 'back' : 'front'
  return (
    <div className="relative h-[300px] w-[150px] shrink-0"
      role="img" aria-label={`${sex === 'female' ? 'Female' : 'Male'} figure, ${showing} view: upper body ${upperPct}% of sets, lower body ${lowerPct}%${legsBehind ? ', legs need work' : ''}`}>
      <div aria-hidden="true" className="absolute inset-x-[-10px] top-2.5 bottom-5 rounded-full bg-[radial-gradient(closest-side,rgb(76_208_125/0.2),transparent)]" />
      <svg aria-hidden="true" width="150" height="24" viewBox="0 0 150 24" className="absolute bottom-0 left-0">
        <ellipse cx="75" cy="12" rx="52" ry="8" fill="none" stroke="var(--color-line)" strokeWidth="1.5" />
        <ellipse className="fig-ring" cx="75" cy="12" rx="52" ry="8" fill="none" stroke="var(--color-up)" strokeWidth="1.5" strokeDasharray="22 140" />
      </svg>
      <div aria-hidden="true" className="absolute top-0 left-0 h-[284px] w-[150px]">
        {step > 0 && <div className="absolute inset-0"><Side sex={sex} side={under} legsBehind={legsBehind} /></div>}
        <div key={step} className={`absolute inset-0 ${step > 0 ? 'fig-wipe' : ''}`}><Side sex={sex} side={showing} legsBehind={legsBehind} /></div>
        <div key={`s${step}`} className="fig-scan pointer-events-none absolute inset-x-0 top-0 h-10 bg-[linear-gradient(transparent,rgb(245_245_247/0.16)_85%,rgb(245_245_247/0.9))]" />
      </div>
    </div>
  )
}

export function FigureToggle() {
  const sex = usePrefs((s) => s.figure || 'male')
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
