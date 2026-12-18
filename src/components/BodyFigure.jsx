import { usePrefs } from '../store'

import Figure3D from './Figure3D'

/** The athlete on a platform, turning clockwise front to back. Legs pulse when they need work. */
export default function BodyFigure({ upperPct, lowerPct, legsBehind }) {
  const sex = usePrefs((s) => s.figure || 'male')
  return (
    <div className="relative h-[300px] w-[150px] shrink-0"
      role="img" aria-label={`${sex === 'female' ? 'Female' : 'Male'} figure turning: upper body ${upperPct}% of sets, lower body ${lowerPct}%${legsBehind ? ', legs need work' : ''}`}>
      <div aria-hidden="true" className="absolute inset-x-[-10px] top-2.5 bottom-5 rounded-full bg-[radial-gradient(closest-side,rgb(76_208_125/0.2),transparent)]" />
      <svg aria-hidden="true" width="150" height="24" viewBox="0 0 150 24" className="absolute bottom-0 left-0">
        <ellipse cx="75" cy="12" rx="52" ry="8" fill="none" stroke="var(--color-line)" strokeWidth="1.5" />
        <ellipse className="fig-ring" cx="75" cy="12" rx="52" ry="8" fill="none" stroke="var(--color-up)" strokeWidth="1.5" strokeDasharray="22 140" />
      </svg>
      <Figure3D key={sex} sex={sex} legsBehind={legsBehind} className="absolute top-0 left-0 h-[290px] w-[150px]" />
      <div aria-hidden="true" className="fig-scan pointer-events-none absolute inset-x-2.5 -top-10 h-10 bg-[linear-gradient(transparent,rgb(245_245_247/0.16)_85%,rgb(245_245_247/0.9))]" />
    </div>
  )
}

export function FigureToggle() {
  const sex = usePrefs((s) => s.figure || 'male')
  const setFigure = usePrefs((s) => s.setFigure)
  return (
    <div role="radiogroup" aria-label="Body figure" className="grid grid-cols-2 gap-1 rounded-xl bg-chalk p-1">
      {[['male', 'Male'], ['female', 'Female']].map(([id, label]) => (
        <button key={id} type="button" role="radio" aria-checked={sex === id} onClick={() => setFigure(id)}
          className={`press h-9 rounded-lg text-sm font-semibold ${sex === id ? 'bg-panel text-ink shadow-sm' : 'text-mute'}`}>{label}</button>
      ))}
    </div>
  )
}
