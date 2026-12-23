import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { DEMO, api } from '../api'
import { missingLifts } from '../api/trend'
import { dayMonth, plural } from '../format'
import { GENDERS, useFigure, useSaveGender } from '../lib/figure'
import { useBuilder } from '../lib/useBuilder'
import { useWatch } from '../lib/useWatch'
import { APK_URL, NATIVE } from '../native/health'
import { useAuth, usePrefs } from '../store'
import { PIN_STEPS } from '../units'
import BigThreeEditor from '../components/BigThreeEditor'
import PickSheet from '../components/PickSheet'
import SpringSheet from '../components/SpringSheet'
import Stepper from '../components/Stepper'
import StepsGoalSheet from '../components/StepsGoalSheet'
import { useColorMode } from '../components/ThemePicker'
import { Button, Icon, Notice } from '../components/ui'
import { HealthConnectControls, SOURCE } from './Sleep'

/** Its own full screen: back on the left, no tab bar. */
function Screen({ title, up, children }) {
  const navigate = useNavigate()
  useEffect(() => { window.scrollTo(0, 0) }, [])
  // Opened from inside the app: go back to where you were. Opened by its address: go up one.
  const back = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate(up, { replace: true }))
  return (
    <div id="page-root" className="min-h-dvh bg-chalk">
      <main className="mx-auto w-full max-w-[560px] px-4 pt-[calc(env(safe-area-inset-top)+12px)] pb-[calc(env(safe-area-inset-bottom)+40px)]">
        <div className="flex h-12 items-center gap-1">
          <button type="button" aria-label="Back" onClick={back} className="press -ml-2.5 grid h-12 w-11 place-items-center">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
          </button>
          <h1 className="text-xl font-bold">{title}</h1>
        </div>
        {children}
      </main>
    </div>
  )
}

function Group({ title, children }) {
  return (
    <section className="mt-6">
      <h2 className="mb-2 ml-1 text-sm font-semibold text-mute">{title}</h2>
      <div className="divide-y divide-line overflow-hidden rounded-[22px] bg-panel">{children}</div>
    </section>
  )
}

const ROW = 'flex min-h-15 w-full items-center justify-between gap-3 py-2 pl-4'
const Words = ({ title, sub }) => (
  <span className="min-w-0">
    <span className="block leading-5 font-medium">{title}</span>
    {sub && <span className="mt-0.5 block text-[13px] leading-[18px] text-mute">{sub}</span>}
  </span>
)

/** A row that opens something: the value now, and a chevron. */
function Go({ title, sub, value, onClick, disabled }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`press ${ROW} pr-3 text-left`}>
      <Words title={title} sub={sub} />
      <span className="num flex shrink-0 items-center gap-1.5 text-mute">{value}
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
      </span>
    </button>
  )
}

function Pair({ title, options, value, onChange }) {
  return (
    <div className={`${ROW} pr-2`}>
      <Words title={title} />
      <span role="radiogroup" aria-label={title} className="grid shrink-0 grid-cols-[repeat(2,74px)] rounded-xl bg-chalk p-1">
        {options.map(([id, label]) => (
          <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onChange(id)}
            className={`press h-10 rounded-[9px] text-[15px] font-semibold ${value === id ? 'bg-solid text-on-solid' : 'text-mute'}`}>{label}</button>
        ))}
      </span>
    </div>
  )
}

function OnOff({ title, sub, checked, onChange }) {
  return (
    <label className={`${ROW} cursor-pointer pr-4`}>
      <Words title={title} sub={sub} />
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)}
        className="h-7 w-12 shrink-0 cursor-pointer appearance-none rounded-full bg-hint transition-colors before:block before:h-6 before:w-6 before:translate-x-0.5 before:translate-y-0.5 before:rounded-full before:bg-white before:transition-transform checked:bg-up checked:before:translate-x-[22px]" />
    </label>
  )
}

/** One number, with minus and plus. onSave can return a promise; the sheet stays until it is saved. */
function NumberSheet({ title, sub, start, min, max, onSave, onClose }) {
  const [value, setValue] = useState(start)
  const fit = (n) => Math.max(min, Math.min(max, n))
  const save = useMutation({ mutationFn: async () => onSave(fit(value)) })
  return (
    <SpringSheet open onClose={onClose} label={title}>
      {(close) => (
        <>
          <p className="text-xl font-bold">{title}</p>
          <p className="mt-1 text-mute">{sub}</p>
          <Stepper tall whole label={title} width="4rem" className="mt-4 border-mute" value={String(value)} onType={(t) => t !== '' && setValue(Number(t))} onStep={(by) => setValue(fit(value + by))} />
          {save.isError && <div className="mt-3"><Notice tone="error">{save.error.message}</Notice></div>}
          <Button variant="ink" size="lg" className="mt-5 w-full" disabled={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: close })}>{save.isPending ? 'Saving' : 'Save'}</Button>
        </>
      )}
    </SpringSheet>
  )
}

/** How far one pin moves a machine or cable stack: it sets the next weight the app asks for. */
function PinSheet({ onClose }) {
  const { unit, pinStep, setPinStep } = usePrefs()
  const usual = PIN_STEPS[unit]
  const [custom, setCustom] = useState(!usual.includes(pinStep))
  const [typed, setTyped] = useState(null)
  const set = (step) => { if (step > 0 && step <= 100) setPinStep(step) }
  const row = 'press flex h-14 w-full items-center justify-between border-t border-line text-left text-[17px] font-semibold num'
  const choices = [...usual.map((s) => [s, `${s} ${unit}`]), ['custom', 'Custom']]
  return (
    <SpringSheet open onClose={onClose} label="One pin">
      {(close) => (
        <>
          <p className="text-xl font-bold">One pin</p>
          <p className="mt-1 mb-3 text-mute">How much the next weight goes up by on machines and cables.</p>
          <div role="radiogroup" aria-label="One pin">
            {choices.map(([id, label]) => {
              const on = custom ? id === 'custom' : id === pinStep
              return (
                <button key={id} type="button" role="radio" aria-checked={on} className={row}
                  onClick={() => { setTyped(null); setCustom(id === 'custom'); if (id !== 'custom') setPinStep(id) }}>{label}{on && <Icon name="check" className="h-5 w-5" />}</button>
              )
            })}
          </div>
          {custom && (
            <Stepper tall label={`Your pin in ${unit}`} width="5rem" className="mt-1 border-mute" value={typed ?? String(pinStep)}
              onType={(t) => { setTyped(t); set(Number(t)) }} onStep={(by) => { setTyped(null); set(Math.max(0.5, pinStep + by * 0.5)) }} />
          )}
          <Button variant="ink" size="lg" className="mt-5 w-full" onClick={close}>Done</Button>
        </>
      )}
    </SpringSheet>
  )
}

export default function Settings() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user, setUser, signOut } = useAuth()
  const prefs = usePrefs()
  const mode = useColorMode(), figure = useFigure(), watch = useWatch(), builder = useBuilder()
  const lifts = useQuery({ queryKey: ['lifts'], queryFn: api.lifts })
  const gender = useSaveGender()
  const [sheet, setSheet] = useState(null)
  const close = () => setSheet(null)
  const missing = lifts.data ? missingLifts(lifts.data, prefs.bigThree).map((g) => g.title) : []
  const workouts = user?.weeklyWorkoutGoal ?? 3, steps = user?.weeklyStepsGoal ?? 70000
  const saveWorkouts = async (weeklyWorkoutGoal) => {
    setUser(await api.updateProfile({ weeklyWorkoutGoal, weeklyStepsGoal: steps }))
    queryClient.invalidateQueries()
  }
  return (
    <Screen title="Settings" up="/">
      <Group title="Training">
        <Pair title="Units" options={[['kg', 'Kg'], ['lbs', 'Lbs']]} value={prefs.unit} onChange={prefs.setUnit} />
        <Go title="One pin" sub="Machines and cables" value={`${prefs.pinStep} ${prefs.unit}`} onClick={() => setSheet('pin')} />
        <Go title="Your big three" sub={missing.length ? `Not logged yet: ${missing.join(', ')}` : 'The lifts on Today'} disabled={!lifts.data} onClick={() => setSheet('three')} />
        <Go title="Workouts a week" value={workouts} onClick={() => setSheet('workouts')} />
        <Go title="Leg days a week" value={prefs.legDaysGoal} onClick={() => setSheet('legs')} />
        <OnOff title="Build a workout" sub="Pick muscles, get today's exercises" checked={builder.on} onChange={builder.set} />
        <OnOff title="Set flag" sub={'"Clean good reps only." when a set starts'} checked={prefs.flags !== false} onChange={prefs.setFlags} />
      </Group>
      <Group title="Look">
        <Pair title="Theme" options={[['dark', 'Dark'], ['light', 'Light']]} value={mode} onChange={prefs.setColorMode} />
        {!DEMO && <Go title="Gender" value={gender.isPending ? 'Saving' : GENDERS.find(([id]) => id === user?.gender)?.[1] || 'Not set'} onClick={() => setSheet('gender')} />}
        <Pair title="Body figure" options={[['male', 'Male'], ['female', 'Female']]} value={figure} onChange={prefs.setFigure} />
      </Group>
      {gender.isError && <div className="mt-2"><Notice tone="error">{gender.error.message}</Notice></div>}
      <Group title="Watch">
        <Go title="Watch" value={watch ? 'Connected' : 'Not connected'} onClick={() => navigate('/settings/watch')} />
        <Go title="Steps a day" value={Math.round(steps / 7).toLocaleString()} onClick={() => setSheet('steps')} />
      </Group>
      {!DEMO && (
        <Group title="Account">
          <div className={`${ROW} pr-4`}><Words title="Signed in as" /><span className="min-w-0 truncate text-mute">{user?.email}</span></div>
          <button type="button" onClick={() => { signOut(); queryClient.clear(); navigate('/', { replace: true }) }} className={`press ${ROW} pr-4 text-left font-medium text-down`}>Log out</button>
        </Group>
      )}

      {sheet === 'pin' && <PinSheet onClose={close} />}
      {sheet === 'three' && <BigThreeEditor lifts={lifts.data} onClose={close} />}
      {sheet === 'steps' && <StepsGoalSheet goal={steps / 7} onClose={close} />}
      {sheet === 'gender' && <PickSheet title="Gender" options={GENDERS.map(([value, label]) => ({ value, label }))} value={user?.gender} onPick={(id) => gender.mutate(id)} onClose={close} />}
      {sheet === 'workouts' && <NumberSheet title="Workouts a week" sub="Hit it and the week counts toward your streak." start={workouts} min={1} max={14} onSave={saveWorkouts} onClose={close} />}
      {sheet === 'legs' && <NumberSheet title="Leg days a week" sub={`Today reminds you when you are short.`} start={prefs.legDaysGoal} min={0} max={7} onSave={prefs.setLegDaysGoal} onClose={close} />}
    </Screen>
  )
}

const STEPS = [
  'In Samsung Health, open Settings, then Health Connect. Allow steps and sleep.',
  'Download the RepCheck app and let your browser install it.',
  'Open it, sign in, come back to this page and tap Connect.',
]

export function Watch() {
  const status = useQuery({ queryKey: ['sync-status'], queryFn: api.syncStatus })
  const connected = useWatch()
  const s = status.data
  return (
    <Screen title="Watch" up="/settings">
      <section className="mt-3 rounded-[22px] bg-panel p-4">
        <p className="text-xl font-bold">{connected ? 'Connected' : status.isPending ? 'Checking' : 'Not connected'}</p>
        <p className="mt-1 text-mute">{s?.lastNight ? `Last night synced: ${dayMonth(s.lastNight)}, from ${SOURCE[s.lastSource] || s.lastSource}.` : connected ? 'Steps and sleep show up on Today.' : 'Connect it and steps and sleep show up on Today too.'}</p>
      </section>
      <section className="mt-6">
        <h2 className="mb-2 ml-1 text-sm font-semibold text-mute">Galaxy Watch and other Android watches</h2>
        <div className="rounded-[22px] bg-panel px-4 pt-1 pb-4">
          {NATIVE ? <HealthConnectControls /> : (
            <>
              <ol aria-label={plural(STEPS.length, 'step')} className="divide-y divide-line">
                {STEPS.map((text, i) => (
                  <li key={text} className="flex gap-3 py-3">
                    <span aria-hidden="true" className="num grid h-7 w-7 shrink-0 place-items-center rounded-full bg-field text-sm font-bold">{i + 1}</span>
                    <span className="pt-0.5">{text}</span>
                  </li>
                ))}
              </ol>
              <a href={APK_URL} className="press mt-2 grid h-13 place-items-center rounded-xl bg-solid font-semibold text-on-solid">Download the Android app</a>
            </>
          )}
        </div>
      </section>
    </Screen>
  )
}
