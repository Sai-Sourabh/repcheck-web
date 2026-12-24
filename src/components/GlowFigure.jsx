import { REGIONS } from '../api/buildDay'

const URL = `${import.meta.env.BASE_URL}figures/`
const NAMES = REGIONS.map((r) => r.key)
const SHOWS = { front: NAMES.filter((k) => k !== 'back'), back: NAMES.filter((k) => k !== 'chest' && k !== 'abs') }
const hide = (e) => { e.currentTarget.style.visibility = 'hidden' }

/** The body, dimmed, with the picked regions lit up. The glow pictures carry a 48px margin for their halo. */
export default function GlowFigure({ sex, side, lit, onTurn }) {
  return (
    <button type="button" onClick={onTurn} aria-label={`${side === 'front' ? 'Front' : 'Back'} view. Turn the figure`} className="press block w-full text-mute">
      <span className="relative block aspect-[555/1050] w-full">
        {['front', 'back'].map((view) => (
          <span key={view} className={`absolute inset-0 ${view === side ? 'glow-turn' : 'invisible'}`}>
            {['upper', 'lower'].map((half) => (
              <img key={half} src={`${URL}${sex}-${view}-${half}-plain.webp`} alt="" draggable="false" onError={hide} className="glow-body absolute inset-0 h-full w-full" />
            ))}
            {SHOWS[view].map((key) => (
              <img key={key} src={`${URL}glow/${sex}-${view}-${key}.webp`} alt="" draggable="false" onError={hide} data-glow={key} data-on={lit.includes(key)}
                className={`glow-part pointer-events-none absolute top-[-4.571%] left-[-8.649%] h-[109.143%] w-[117.297%] max-w-none ${lit.includes(key) ? 'opacity-100' : 'opacity-0'}`} />
            ))}
          </span>
        ))}
      </span>
      <span className="mt-2 flex items-center justify-center gap-1.5 text-[13px] font-medium">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 0 1 14-5.300L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.300L4 15M4 20v-5h5" /></svg>
        {side === 'front' ? 'Front' : 'Back'}
      </span>
    </button>
  )
}
