import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { plural, titleCase } from '../format'
import { MUSCLES } from '../api/math'
import { CATEGORIES, SPLIT_PRESETS, defaultTarget, focusLabel, focusOf, presetDays, starterPicks } from '../api/splits'
import { STARTERS } from '../api/catalog'
import { ROWS, ROW_INSIDE } from '../components/rows'
import ExercisePicker, { useExercises } from '../components/ExercisePicker'
import TickGrid from '../components/TickGrid'
import { ask } from '../components/Confirm'
import { Async, Button, Empty, Field, Icon, Input, Notice, PageTitle, Panel, Select } from '../components/ui'

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const blank = () => ({ id: null, name: '', splitType: 'PPL', days: presetDays('PPL') })
const move = (list, from, to) => {
  if (to < 0 || to >= list.length) return list
  const copy = [...list]
  copy.splice(to, 0, copy.splice(from, 1)[0])
  return copy
}

function Stepper({ label, value, min, max, onChange }) {
  return (
    <span className="inline-flex items-center gap-1" role="group" aria-label={label}>
      <button type="button" aria-label={`Fewer ${label}`} onClick={() => onChange(Math.max(min, value - 1))} className="press grid h-9 w-9 place-items-center rounded-md border border-line text-mute hover:border-mute"><Icon name="minus" /></button>
      <span className="num w-7 text-center text-lg font-bold">{value}</span>
      <button type="button" aria-label={`More ${label}`} onClick={() => onChange(Math.min(max, value + 1))} className="press grid h-9 w-9 place-items-center rounded-md border border-line text-mute hover:border-mute"><Icon name="plus" /></button>
    </span>
  )
}

/** Which muscles the picker shows for a day. Collapsed to one line until you want to change it. */
function FocusRow({ day, onChange }) {
  const [open, setOpen] = useState(false)
  const focus = focusOf(day)
  const toggle = (value) => onChange(focus.includes(value) ? focus.filter((f) => f !== value) : [...focus, value])
  return (
    <div className="px-4 pt-2">
      <p className="text-sm text-mute">
        Showing: <span className="font-semibold text-ink">{focusLabel(focus)}</span>{' '}
        <button type="button" className="font-semibold text-accent underline underline-offset-2" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Done' : 'Change'}
        </button>
      </p>
      {open && (
        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Muscles for this day">
          {[...CATEGORIES, ...MUSCLES].map((value) => {
            const on = focus.includes(value)
            return (
              <button key={value} type="button" aria-pressed={on} onClick={() => toggle(value)}
                className={`press h-8 rounded-full border px-3 text-sm font-semibold ${on ? 'border-solid bg-solid text-on-solid' : 'border-line text-mute'}`}>
                {titleCase(value)}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function Editor({ initial, onClose }) {
  const queryClient = useQueryClient()
  const exercises = useExercises()
  const names = useMemo(() => new Map((exercises.data || []).map((e) => [e.id, e.name])), [exercises.data])
  const [plan, setPlan] = useState(initial)
  const [pickingFor, setPickingFor] = useState(null)
  const [openDay, setOpenDay] = useState(0)

  const setDay = (index, patch) => setPlan({ ...plan, days: plan.days.map((d, i) => (i === index ? { ...d, ...patch } : d)) })
  const setExercise = (dayIndex, exIndex, patch) =>
    setDay(dayIndex, { exercises: plan.days[dayIndex].exercises.map((e, i) => (i === exIndex ? { ...e, ...patch } : e)) })
  const changeSplit = async (splitType) => {
    const untouched = plan.days.every((d) => d.exercises.length === 0)
    if (!untouched && !(await ask({ title: 'Switch split?', message: 'The days and exercises you added here will be replaced.', action: 'Switch split' }))) return
    setPlan({ ...plan, splitType, days: presetDays(splitType) })
    setOpenDay(0)
  }
  // Ticking in the picker adds the exercise with starter sets x reps; unticking removes it.
  const toggleExercise = (dayIndex, exercise) => {
    const day = plan.days[dayIndex]
    const has = day.exercises.some((e) => e.exerciseId === exercise.id)
    setDay(dayIndex, {
      exercises: has ? day.exercises.filter((e) => e.exerciseId !== exercise.id)
        : [...day.exercises, { exerciseId: exercise.id, ...defaultTarget(exercise) }],
    })
  }

  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: plan.name, splitType: plan.splitType,
        days: plan.days.map((d) => ({
          name: d.name || 'Day', focus: focusOf(d),
          exercises: d.exercises.map(({ exerciseId, targetSets, targetReps }) => ({ exerciseId, targetSets, targetReps })),
        })),
      }
      return plan.id ? api.updateTemplate(plan.id, body) : api.createTemplate(body)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['templates'] })
      onClose()
    },
  })

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
      <PageTitle>{plan.id ? 'Edit plan' : 'New plan'}</PageTitle>
      <Panel className="grid gap-3 p-4 sm:grid-cols-2">
        <Field label="Plan name"><Input required value={plan.name} onChange={(e) => setPlan({ ...plan, name: e.target.value })} placeholder="Push Pull Legs" /></Field>
        <Field label="Split">
          <Select title="Split" value={SPLIT_PRESETS.some((p) => p.id === plan.splitType) ? plan.splitType : 'Custom'} onChange={(e) => changeSplit(e.target.value)}>
            {SPLIT_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </Select>
        </Field>
      </Panel>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Days">
        {plan.days.map((day, dayIndex) => {
          const on = dayIndex === openDay
          return (
            <button key={dayIndex} type="button" role="tab" aria-selected={on} onClick={() => setOpenDay(dayIndex)}
              className={`press shrink-0 rounded-lg border px-3 py-2 text-left ${on ? 'border-solid bg-solid text-on-solid' : 'border-line'}`}>
              <span className="block text-sm font-semibold">{day.name || `Day ${dayIndex + 1}`}</span>
              {plan.days.length >= 6 && <span className={`block text-xs font-semibold ${on ? 'opacity-80' : 'text-mute'}`}>{WEEKDAYS[dayIndex] || 'Extra'}</span>}
              <span className={`block text-xs ${on ? 'opacity-80' : 'text-mute'}`}>{day.exercises.length ? plural(day.exercises.length, 'exercise') : 'Nothing yet'}</span>
            </button>
          )
        })}
        <button type="button" onClick={() => { setPlan({ ...plan, days: [...plan.days, { name: `Day ${plan.days.length + 1}`, focus: [], exercises: [] }] }); setOpenDay(plan.days.length) }}
          className="press shrink-0 rounded-lg border border-dashed border-line px-3 py-2 text-sm font-semibold text-mute">Add day</button>
      </div>

      {plan.days[openDay] && (() => {
        const dayIndex = openDay
        const day = plan.days[dayIndex]
        const selected = new Set(day.exercises.map((e) => e.exerciseId))
        return (
          <Panel key={dayIndex} role="tabpanel">
            <div className="flex items-center gap-2 px-4 pt-4">
              <Input aria-label={`Day ${dayIndex + 1} name`} value={day.name} onChange={(e) => setDay(dayIndex, { name: e.target.value })} className="num !text-xl font-semibold" />
            </div>
            <div className="flex flex-wrap gap-2 px-4 pt-3">
              <Button variant="quiet" size="sm" onClick={() => {
                const copy = { ...day, exercises: day.exercises.map((e) => ({ ...e })), focus: [...focusOf(day)] }
                setPlan({ ...plan, days: [...plan.days, copy] }); setOpenDay(plan.days.length)
              }}>Duplicate day</Button>
              <Button variant="quiet" size="sm" disabled={dayIndex === 0} aria-label="Move day earlier"
                onClick={() => { setPlan({ ...plan, days: move(plan.days, dayIndex, dayIndex - 1) }); setOpenDay(dayIndex - 1) }}>Move earlier</Button>
              <Button variant="quiet" size="sm" disabled={dayIndex === plan.days.length - 1} aria-label="Move day later"
                onClick={() => { setPlan({ ...plan, days: move(plan.days, dayIndex, dayIndex + 1) }); setOpenDay(dayIndex + 1) }}>Move later</Button>
              <Button variant="danger" size="sm" className="ml-auto" disabled={plan.days.length === 1}
                onClick={() => { setPlan({ ...plan, days: plan.days.filter((_, i) => i !== dayIndex) }); setOpenDay(Math.max(0, dayIndex - 1)) }}>Remove day</Button>
            </div>
            <FocusRow day={day} onChange={(focus) => setDay(dayIndex, { focus })} />
            <div className="p-4">
              {day.exercises.length === 0 && starterPicks(exercises.data || [], focusOf(day), STARTERS).length > 0 && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-line p-3">
                  <p className="text-sm text-mute">In a hurry? Start from the usual lifts and swap what you like.</p>
                  <Button size="sm" onClick={() => setDay(dayIndex, {
                    exercises: starterPicks(exercises.data || [], focusOf(day), STARTERS).map((e) => ({ exerciseId: e.id, ...defaultTarget(e) })),
                  })}>Fill with a starter set</Button>
                </div>
              )}
              <TickGrid key={dayIndex} exercises={exercises.data || []} focus={focusOf(day)} selected={selected} onToggle={(exercise) => toggleExercise(dayIndex, exercise)} />
              <button type="button" className="mt-3 text-sm font-semibold text-accent underline underline-offset-2" onClick={() => setPickingFor(dayIndex)}>Create your own exercise</button>
            </div>
            {day.exercises.length > 0 && (
              <>
                <h3 className="border-t border-line px-4 pt-3 font-semibold">Sets and reps</h3>
                <ul className={`mt-2 px-4 pb-4 ${ROWS}`}>
                  {day.exercises.map((exercise, exIndex) => (
                    <li key={exercise.exerciseId} className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3.5 py-3 ${ROW_INSIDE}`}>
                      <span className="min-w-0 flex-1 basis-40 truncate font-semibold">{names.get(exercise.exerciseId) || exercise.exerciseName || 'Exercise'}</span>
                      <span className="flex items-center gap-2 text-sm text-mute">
                        <Stepper label="sets" value={exercise.targetSets} min={1} max={10} onChange={(v) => setExercise(dayIndex, exIndex, { targetSets: v })} />
                        sets of
                        <Stepper label="reps" value={exercise.targetReps} min={1} max={30} onChange={(v) => setExercise(dayIndex, exIndex, { targetReps: v })} />
                      </span>
                      <span className="flex gap-1">
                        <button type="button" aria-label="Move up" disabled={exIndex === 0} onClick={() => setDay(dayIndex, { exercises: move(day.exercises, exIndex, exIndex - 1) })} className="press grid h-9 w-9 place-items-center rounded-md border border-line text-mute disabled:opacity-30"><Icon name="up" /></button>
                        <button type="button" aria-label="Move down" disabled={exIndex === day.exercises.length - 1} onClick={() => setDay(dayIndex, { exercises: move(day.exercises, exIndex, exIndex + 1) })} className="press grid h-9 w-9 place-items-center rounded-md border border-line text-mute disabled:opacity-30"><Icon name="down" /></button>
                        <button type="button" aria-label="Remove exercise" onClick={() => setDay(dayIndex, { exercises: day.exercises.filter((_, i) => i !== exIndex) })} className="press grid h-9 w-9 place-items-center rounded-md border border-line text-down hover:border-down"><Icon name="close" /></button>
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {dayIndex < plan.days.length - 1 && (
              <div className="border-t border-line px-4 py-3">
                <Button variant="quiet" size="sm" onClick={() => { setOpenDay(dayIndex + 1); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
                  Next: {plan.days[dayIndex + 1].name || `Day ${dayIndex + 2}`}
                </Button>
              </div>
            )}
          </Panel>
        )
      })()}

      {save.isError && <Notice tone="error">{save.error.message}</Notice>}
      <div className="flex gap-2">
        <Button type="submit" size="lg" disabled={save.isPending}>{save.isPending ? 'Saving' : 'Save plan'}</Button>
        <Button variant="quiet" size="lg" onClick={onClose}>Cancel</Button>
      </div>

      {pickingFor !== null && (
        <ExercisePicker
          title={plan.days[pickingFor].name || 'Add exercises'}
          focus={focusOf(plan.days[pickingFor])}
          selected={new Set(plan.days[pickingFor].exercises.map((e) => e.exerciseId))}
          onToggle={(exercise) => toggleExercise(pickingFor, exercise)}
          onClose={() => setPickingFor(null)} />
      )}
    </form>
  )
}

export default function Plans() {
  const queryClient = useQueryClient()
  const templates = useQuery({ queryKey: ['templates'], queryFn: api.listTemplates })
  const [editing, setEditing] = useState(null)
  const [expanded, setExpanded] = useState(() => new Set())
  const toggle = (id) => setExpanded((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next })
  const remove = useMutation({ mutationFn: api.deleteTemplate, onSuccess: () => queryClient.invalidateQueries({ queryKey: ['templates'] }) })

  if (editing) return <Editor initial={editing} onClose={() => setEditing(null)} />

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <PageTitle>Plans</PageTitle>
          <p className="mt-2 text-mute">Your splits. Each day becomes a one-tap start on the Log screen.</p>
        </div>
        <Button size="lg" onClick={() => setEditing(blank())}>New plan</Button>
      </div>
      <Async query={templates} empty={<Panel><Empty title="No plans yet" action={<Button onClick={() => setEditing(blank())}>Create your first plan</Button>}>Set up PPL, upper / lower, or any split you run.</Empty></Panel>}>
        {(data) => data.map((template) => {
          const open = expanded.has(template.id)
          const listId = `plan-days-${template.id}`
          return (
            <Panel key={template.id}>
              <div className="flex items-start gap-3 p-4">
                <button type="button" aria-expanded={open} aria-controls={listId} onClick={() => toggle(template.id)}
                  className="press -m-2 flex min-w-0 flex-1 items-start gap-2 rounded-xl p-2 text-left">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
                    className={`mt-0.5 shrink-0 text-mute transition-transform duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none ${open ? 'rotate-90' : ''}`}><path d="M9 6l6 6-6 6" /></svg>
                  <span className="min-w-0">
                    <span className="block text-xl leading-6 font-bold">{template.name}</span>
                    <span className="mt-1 block text-sm text-mute">{SPLIT_PRESETS.find((p) => p.id === template.splitType)?.label || template.splitType || 'Custom'} · {plural(template.days.length, 'day')}</span>
                  </span>
                </button>
                <span className="flex shrink-0 gap-2">
                  <Button variant="quiet" size="sm" onClick={() => setEditing(JSON.parse(JSON.stringify(template)))}>Edit</Button>
                  <Button variant="danger" size="sm" onClick={async () => { if (await ask({ title: `Delete ${template.name}?`, message: 'Logged workouts are kept.', action: 'Delete plan' })) remove.mutate(template.id) }}>Delete</Button>
                </span>
              </div>
              <div id={listId} className={`grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`} inert={!open}>
                <ul className="min-h-0 overflow-hidden">
                  {template.days.map((day, index) => (
                    <li key={index} className={`mx-4 mb-2 px-4 py-3 last:mb-4 ${ROW_INSIDE}`}>
                      <p className="font-semibold">{day.name}{focusOf(day).length > 0 && <span className="ml-2 text-sm font-normal text-mute">{focusLabel(focusOf(day))}</span>}</p>
                      <p className="mt-0.5 text-sm text-mute">
                        {day.exercises.length ? day.exercises.map((e) => `${e.exerciseName} ${e.targetSets}×${e.targetReps}`).join(', ') : 'No exercises yet.'}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            </Panel>
          )
        })}
      </Async>
    </div>
  )
}
