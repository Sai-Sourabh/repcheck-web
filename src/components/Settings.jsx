import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { DEMO, api } from '../api'
import { useAuth, usePrefs } from '../store'
import { useColorMode } from './ThemePicker'
import { Button, Field, Input, Notice, Panel, PanelHead } from './ui'
import { FigureToggle } from './BodyFigure'
import { GENDERS, useSaveGender } from '../lib/figure'
import { useBuilder } from '../lib/useBuilder'

export function Goals() {
  const queryClient = useQueryClient()
  const { user, signOut, setUser } = useAuth()
  const [form, setForm] = useState(null)
  const { legDaysGoal, setLegDaysGoal } = usePrefs()
  const values = form || { weeklyWorkoutGoal: user?.weeklyWorkoutGoal ?? 3, weeklyStepsGoal: user?.weeklyStepsGoal ?? 70000 }
  const save = useMutation({
    mutationFn: () => api.updateProfile({ weeklyWorkoutGoal: Number(values.weeklyWorkoutGoal), weeklyStepsGoal: Number(values.weeklyStepsGoal) }),
    onSuccess: (updated) => { setUser(updated); setForm(null); queryClient.invalidateQueries() },
  })
  return (
    <Panel>
      <PanelHead title="Weekly goals" hint="A week counts toward a streak when you hit these. Leg days save on this device." />
      <form className="flex flex-wrap items-end gap-3 px-4 pb-4" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
        <Field label="Workouts per week" className="w-40"><Input required type="number" min="1" max="14" value={values.weeklyWorkoutGoal} onChange={(e) => setForm({ ...values, weeklyWorkoutGoal: e.target.value })} /></Field>
        <Field label="Leg days per week" className="w-40"><Input type="number" min="0" max="7" value={legDaysGoal} onChange={(e) => setLegDaysGoal(Math.max(0, Math.min(7, Number(e.target.value) || 0)))} /></Field>
        <Field label="Steps per week" className="w-40"><Input required type="number" min="1000" max="500000" step="1000" value={values.weeklyStepsGoal} onChange={(e) => setForm({ ...values, weeklyStepsGoal: e.target.value })} /></Field>
        <Button type="submit" disabled={save.isPending || !form}>Save goals</Button>
        {save.isSuccess && !form && <span className="text-sm font-semibold text-up">Saved</span>}
        {save.isError && <div className="w-full"><Notice tone="error">{save.error.message}</Notice></div>}
      </form>
      {!DEMO && (
        <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
          <span className="truncate text-sm text-mute">Signed in as {user?.email}</span>
          <Button variant="quiet" size="sm" onClick={() => { signOut(); queryClient.clear() }}>Log out</Button>
        </div>
      )}
    </Panel>
  )
}


function Switch({ title, hint, checked, onChange, className = '' }) {
  return (
    <label className={`flex items-center justify-between gap-4 ${className}`}>
      <span>
        <span className="block font-medium">{title}</span>
        <span className="block text-sm text-mute">{hint}</span>
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)}
        className="h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-plate-soft transition-colors before:block before:h-5 before:w-5 before:translate-x-0.5 before:rounded-full before:bg-ink before:transition-transform checked:bg-up checked:before:translate-x-[22px] checked:before:bg-white" />
    </label>
  )
}

/** On until the first plan is saved; a tap here is remembered on this device. */
export function BuilderPref() {
  const { on, set, hasPlan } = useBuilder()
  return (
    <Panel className="p-4">
      <Switch title="Build a workout" hint={`Pick muscles, get today's exercises.${hasPlan ? '' : ' Turns off when you save your first plan.'}`} checked={on} onChange={set} />
    </Panel>
  )
}

export function Appearance() {
  const mode = useColorMode()
  const setColorMode = usePrefs((s) => s.setColorMode)
  const { flags, setFlags } = usePrefs()
  return (
    <Panel>
      <PanelHead title="Appearance" hint="Dark or light. Saved on this device." />
      <div className="px-4 pb-4">
        <div role="radiogroup" aria-label="Appearance" className="inline-grid grid-cols-2 gap-1 rounded-xl bg-chalk p-1">
          {[['dark', 'Dark'], ['light', 'Light']].map(([id, label]) => (
            <button key={id} type="button" role="radio" aria-checked={mode === id} onClick={() => setColorMode(id)}
              className={`press h-10 rounded-lg px-6 font-semibold ${mode === id ? 'bg-panel text-ink shadow-sm' : 'text-mute'}`}>{label}</button>
          ))}
        </div>
        <Switch className="mt-4" title="Set flag" hint={'"Clean good reps only." pops up when each set starts.'} checked={flags !== false} onChange={setFlags} />
      </div>
    </Panel>
  )
}


export function FigurePref() {
  const gender = useAuth((s) => s.user?.gender)
  const save = useSaveGender()
  const shown = save.isPending ? save.variables : gender
  return (
    <Panel>
      <PanelHead title="Body figure" hint="Shown on Progress." />
      <div className="space-y-4 px-4 pb-4">
        {!DEMO && (
          <div>
            <p className="mb-1.5 text-sm font-medium text-mute">Gender</p>
            <div role="radiogroup" aria-label="Gender" className="grid grid-cols-[1fr_1fr_1.35fr] gap-1 rounded-xl bg-chalk p-1">
              {GENDERS.map(([id, label]) => (
                <button key={id} type="button" role="radio" aria-checked={shown === id} disabled={save.isPending} onClick={() => save.mutate(id)}
                  className={`press h-10 whitespace-nowrap rounded-lg px-1 text-sm font-semibold ${shown === id ? 'bg-panel text-ink shadow-sm' : 'text-mute'}`}>{label}</button>
              ))}
            </div>
            {save.isError && <div className="mt-2"><Notice tone="error">{save.error.message}</Notice></div>}
          </div>
        )}
        <div>
          {!DEMO && <p className="mb-1.5 text-sm font-medium text-mute">Figure</p>}
          <FigureToggle />
        </div>
      </div>
    </Panel>
  )
}
