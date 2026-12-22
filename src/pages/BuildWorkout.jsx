import { useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ALL_KIT, KIT, REGIONS, buildDay, buildFocus, buildMinutes, buildName, targetText } from '../api/buildDay'
import { equipmentLabel } from '../api/catalog'
import { useStartFromDay } from '../api/startDay'
import { useExercises } from '../components/ExercisePicker'
import GlowFigure from '../components/GlowFigure'
import PickSheet from '../components/PickSheet'
import { Async, Notice } from '../components/ui'
import { useFigure } from '../lib/figure'
import { plural } from '../format'
import { useDraft, usePrefs } from '../store'

const Tick = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500" /></svg>
)

/** The one button at the bottom of each step, always in reach. */
function Next({ children, ...rest }) {
  return (
    <div className="sticky bottom-0 mt-auto bg-[linear-gradient(transparent,var(--color-chalk)_28px)] pt-9 pb-[max(20px,env(safe-area-inset-bottom))]">
      <button type="button" {...rest} className="press h-[54px] w-full rounded-2xl bg-solid text-[17px] font-bold text-on-solid disabled:opacity-35">{children}</button>
    </div>
  )
}

// The equipment, unless the name already says it.
const kitOf = (e) => (e.name.toLowerCase().includes(equipmentLabel(e.equipment).toLowerCase()) ? null : equipmentLabel(e.equipment))

const Title = ({ children }) => <h1 className="mt-2 text-[28px] leading-[34px] font-bold tracking-tight">{children}</h1>

function Muscles({ regions, setRegions, onNext }) {
  const sex = useFigure()
  const [side, setSide] = useState('front')
  const toggle = (region) => {
    const on = regions.includes(region.key)
    setRegions(on ? regions.filter((k) => k !== region.key) : [...regions, region.key])
    if (!on && region.side) setSide(region.side) // show what just lit up
  }
  return (
    <>
      <Title>What do you want to train today?</Title>
      <div className="mt-5 grid grid-cols-[53%_minmax(0,1fr)] items-start gap-2">
        <GlowFigure sex={sex} side={side} lit={regions} onTurn={() => setSide(side === 'front' ? 'back' : 'front')} />
        <div role="group" aria-label="Muscles" className="grid gap-2">
          {REGIONS.map((region) => {
            const on = regions.includes(region.key)
            return (
              <button key={region.key} type="button" aria-pressed={on} onClick={() => toggle(region)}
                className={`press flex h-[53px] items-center justify-between gap-1 rounded-2xl border-[1.5px] pr-2.5 pl-3.5 text-left leading-5 font-semibold transition-colors ${on ? 'border-glow bg-glow/18' : 'border-transparent bg-panel'}`}>
                {region.label}
                <Tick className={`h-5 w-5 shrink-0 text-glow ${on ? '' : 'opacity-0'}`} />
              </button>
            )
          })}
        </div>
      </div>
      <button type="button" onClick={() => { setRegions(['chest', 'back', 'legs']); setSide('front') }}
        className="press mt-5 self-center rounded-full bg-plate-soft px-4 py-2.5 text-sm font-semibold text-mute hover:text-ink">Not sure? Pick for me</button>
      <Next disabled={regions.length === 0} onClick={onNext}>Next</Next>
    </>
  )
}

function Gym({ start, onSave }) {
  const [kit, setKit] = useState(start)
  return (
    <>
      <Title>What does your gym have?</Title>
      <p className="mt-1.5 text-[15px] text-mute">You only do this once.</p>
      {KIT.map((group) => (
        <div key={group.title} role="group" aria-label={group.title}>
          <h2 className="mt-5 mb-2 text-sm font-semibold text-mute">{group.title}</h2>
          <div className="overflow-hidden rounded-[18px] bg-panel">
            {group.items.map(([id, label]) => {
              const on = kit.includes(id)
              return (
                <button key={id} type="button" aria-pressed={on} onClick={() => setKit(on ? kit.filter((k) => k !== id) : [...kit, id])}
                  className="flex h-14 w-full items-center justify-between gap-3 border-b border-line px-4 text-left text-[17px] font-medium transition-colors last:border-0 active:bg-field">
                  {label}
                  <span className={`grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[9px] border-[1.5px] ${on ? 'border-glow bg-glow text-on-glow' : 'border-hint'}`}>{on && <Tick className="h-4 w-4" />}</span>
                </button>
              )
            })}
          </div>
        </div>
      ))}
      <Next onClick={() => onSave(kit)}>Build my workout</Next>
    </>
  )
}

function Workout({ regions, kit, swaps, setSwaps, onGym, exercises }) {
  const navigate = useNavigate()
  const { startFromDay, busy } = useStartFromDay()
  const [swapping, setSwapping] = useState(null)
  const [error, setError] = useState(null)
  const day = buildDay({ regions, kit, exercises, swaps })
  const open = day.find((e) => e.slot === swapping)
  const name = buildName(regions)
  const start = async () => {
    setError(null)
    try {
      await startFromDay({ id: null }, { name, focus: buildFocus(regions), exercises: day })
      navigate('/log', { replace: true })
    } catch (e) { setError(e.message) }
  }
  return (
    <>
      <Title>{name}</Title>
      <div className="mt-1.5 flex items-center justify-between gap-3">
        <p className="text-[15px] text-mute">{plural(day.length, 'exercise')}, about {buildMinutes(day.length)} minutes</p>
        <button type="button" onClick={onGym} className="press shrink-0 text-[15px] font-semibold text-mute underline underline-offset-4 hover:text-ink">Equipment</button>
      </div>
      <ul className="mt-4 overflow-hidden rounded-[18px] bg-panel">
        {day.map((e) => (
          <li key={e.slot} className="flex min-h-[74px] items-center justify-between gap-2 border-b border-line py-2.5 pr-2.5 pl-4 last:border-0">
            <span className="min-w-0">
              <span className="block leading-[21px] font-semibold">{e.name}</span>
              <span className="num mt-0.5 block text-sm text-mute">{[kitOf(e), targetText(e)].filter(Boolean).join(', ')}</span>
            </span>
            {e.options.length > 1 && (
              <button type="button" aria-label={`Swap ${e.name}`} onClick={() => setSwapping(e.slot)} className="press h-11 shrink-0 rounded-xl bg-plate-soft px-3.5 text-sm font-semibold">Swap</button>
            )}
          </li>
        ))}
      </ul>
      {error && <div className="mt-4"><Notice tone="error">{error}</Notice></div>}
      <Next disabled={busy !== null || day.length === 0} onClick={start}>{busy ? 'Starting…' : 'Start workout'}</Next>
      {open && (
        <PickSheet title={`Swap ${open.name}`} value={open.exerciseId} onClose={() => setSwapping(null)}
          onPick={(id) => setSwaps({ ...swaps, [open.slot]: id })}
          options={open.options.map((o) => ({ value: o.id, label: <><span className="block leading-[21px]">{o.name}</span>{kitOf(o) && <span className="block text-sm font-normal text-mute">{kitOf(o)}</span>}</> }))} />
      )}
    </>
  )
}

/** Build a workout: muscles, then the gym's equipment (only the first time), then today's exercises. */
export default function BuildWorkout() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const training = useDraft((s) => s.active)
  const { gymKit, setGymKit } = usePrefs()
  const exercises = useExercises()
  const [asksGym] = useState(!gymKit) // decided on arrival, so the step count doesn't change under you
  const [regions, setRegions] = useState([])
  const [swaps, setSwaps] = useState({})
  const step = params.get('step') || 'muscles'

  if (training) return <Navigate to="/log" replace />
  // Reopened in the middle (a refresh, or back from the workout): there is nothing picked yet.
  if (step !== 'muscles' && regions.length === 0) return <Navigate to="/build" replace />

  const go = (to, options) => { navigate(`/build?step=${to}`, options); window.scrollTo(0, 0) }
  const steps = asksGym ? ['muscles', 'gym', 'workout'] : ['muscles', 'workout']
  const at = step === 'gym' && !asksGym ? 1 : steps.indexOf(step)
  return (
    <div id="page-root" className="min-h-dvh bg-chalk">
      <main className="mx-auto flex min-h-dvh w-full max-w-[460px] flex-col px-4 pt-[calc(env(safe-area-inset-top)+12px)]">
        <div className="grid h-11 grid-cols-[44px_1fr_44px] items-center">
          <button type="button" aria-label="Back" onClick={() => (step === 'muscles' ? navigate('/') : navigate(-1))} className="press -ml-2.5 grid h-11 w-11 place-items-center">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
          </button>
          <div role="img" aria-label={`Step ${at + 1} of ${steps.length}`} className="flex justify-center gap-1.5">
            {steps.map((id, i) => <span key={id} className={`h-1 w-7 rounded-full ${i <= at ? 'bg-glow' : 'bg-line'}`} />)}
          </div>
        </div>
        {step === 'muscles' && <Muscles regions={regions} setRegions={(r) => { setRegions(r); setSwaps({}) }} onNext={() => go(gymKit ? 'workout' : 'gym')} />}
        {step === 'gym' && <Gym start={gymKit || ALL_KIT} onSave={(kit) => { const edit = !!gymKit; setGymKit(kit); if (edit) navigate(-1); else go('workout') }} />}
        {step === 'workout' && (
          <Async query={exercises}>
            {(list) => <Workout regions={regions} kit={gymKit || ALL_KIT} swaps={swaps} setSwaps={setSwaps} exercises={list} onGym={() => go('gym')} />}
          </Async>
        )}
      </main>
    </div>
  )
}
