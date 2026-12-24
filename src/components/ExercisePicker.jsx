import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { EXERCISES_STALE } from '../lib/lastSets'
import { searchName } from '../lib/searchName'
import { MUSCLES } from '../api/math'
import { byMuscle, focusLabel, matchesFocus } from '../api/splits'
import { EQUIPMENT, equipmentLabel } from '../api/catalog'
import { plural, titleCase } from '../format'
import { Async, Button, Field, Icon, Input, Notice, Select, Sheet } from './ui'
import { ROWS, ROW_INSIDE } from './rows'

const CATEGORY = { CHEST: 'PUSH', SHOULDERS: 'PUSH', TRICEPS: 'PUSH', BACK: 'PULL', BICEPS: 'PULL', QUADS: 'LEGS', HAMSTRINGS: 'LEGS', GLUTES: 'LEGS', CALVES: 'LEGS', ABS: 'CORE' }
const FOCUS = 'focus'

export const useExercises = () => useQuery({ queryKey: ['exercises'], queryFn: api.listExercises, staleTime: EXERCISES_STALE })

/**
 * Exercise picker.
 * - focus: the day's muscles. The list opens filtered to them; typing a search looks through every exercise.
 * - Single mode (onPick): tapping an exercise picks it and the caller closes the sheet.
 * - Multi mode (selected + onToggle): tapping ticks or unticks, and Done closes. Used when building a plan.
 */
export default function ExercisePicker({ onPick, onClose, exclude = [], focus = [], title, selected, onToggle }) {
  const exercises = useExercises()
  const queryClient = useQueryClient()
  const multi = !!onToggle
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState(focus.length ? FOCUS : '')
  const [creating, setCreating] = useState(false)
  const [draft, setDraft] = useState({ name: '', muscleGroup: focus.find((f) => MUSCLES.includes(f)) || 'CHEST', equipment: 'BARBELL' })

  const create = useMutation({
    mutationFn: () => api.createExercise({ ...draft, category: CATEGORY[draft.muscleGroup], secondaryMuscles: [] }),
    onSuccess: (exercise) => {
      queryClient.invalidateQueries({ queryKey: ['exercises'] })
      if (multi) {
        onToggle(exercise)
        setCreating(false)
        setSearch('')
      } else {
        onPick(exercise)
      }
    },
  })

  const q = search.trim().toLowerCase()
  const visible = useMemo(() => {
    return (exercises.data || [])
      .filter((e) => multi || !exclude.includes(e.id))
      // A search always looks through everything, whatever the filter.
      .filter((e) => (q ? searchName(e, q)
        : filter === FOCUS ? matchesFocus(e, focus)
          : !filter || e.muscleGroup === filter))
      .sort(filter === FOCUS && !q ? byMuscle : (a, b) => a.name.localeCompare(b.name))
  }, [exercises.data, q, filter, focus, exclude, multi])

  const chips = [...(focus.length ? [{ id: FOCUS, label: focusLabel(focus) }] : []), { id: '', label: 'All' },
    ...MUSCLES.map((m) => ({ id: m, label: titleCase(m) }))]
  const count = selected ? selected.size : 0

  return (
    <Sheet title={creating ? 'New exercise' : title || 'Add exercise'} onClose={onClose}>
      {creating ? (
        <form className="space-y-3 p-4" onSubmit={(e) => { e.preventDefault(); create.mutate() }}>
          <Field label="Name"><Input required autoFocus value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Landmine press" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Main muscle">
              <Select title="Main muscle" value={draft.muscleGroup} onChange={(e) => setDraft({ ...draft, muscleGroup: e.target.value })}>
                {MUSCLES.map((m) => <option key={m} value={m}>{titleCase(m)}</option>)}
              </Select>
            </Field>
            <Field label="Equipment">
              <Select title="Equipment" value={draft.equipment} onChange={(e) => setDraft({ ...draft, equipment: e.target.value })}>
                {EQUIPMENT.map((m) => <option key={m} value={m}>{equipmentLabel(m)}</option>)}
              </Select>
            </Field>
          </div>
          {create.isError && <Notice tone="error">{create.error.message}</Notice>}
          <div className="flex gap-2 pt-1">
            <Button type="submit" disabled={create.isPending}>Create and add</Button>
            <Button variant="quiet" onClick={() => setCreating(false)}>Back to list</Button>
          </div>
        </form>
      ) : (
        <>
          <div className="sticky top-0 z-10 space-y-2 border-b border-line bg-panel p-4">
            <Input type="search" placeholder="Search all exercises" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search all exercises" />
            <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4" role="group" aria-label="Filter by muscle">
              {chips.map((chip) => {
                const on = !q && filter === chip.id
                return (
                  <button key={chip.id || 'all'} type="button" onClick={() => { setFilter(chip.id); setSearch('') }} aria-pressed={on}
                    className={`press h-9 shrink-0 rounded-full border px-3 text-sm font-semibold ${on ? 'border-solid bg-solid text-on-solid' : 'border-line text-mute'}`}>
                    {chip.label}
                  </button>
                )
              })}
            </div>
            {q && <p className="text-sm text-mute">Searching every exercise.</p>}
          </div>
          <Async query={exercises}>
            {() => (
              <ul className={`p-4 ${ROWS}`}>
                {visible.map((exercise) => {
                  const ticked = multi && selected.has(exercise.id)
                  return (
                    <li key={exercise.id}>
                      <button type="button" onClick={() => (multi ? onToggle(exercise) : onPick(exercise))} aria-pressed={multi ? ticked : undefined}
                        className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${ROW_INSIDE} ${ticked ? '!bg-plate-soft' : 'active:bg-field'}`}>
                        <span className="min-w-0">
                          <span className="block font-semibold">{exercise.name}</span>
                          <span className="block text-sm text-mute">{titleCase(exercise.muscleGroup)}, {equipmentLabel(exercise.equipment)}{exercise.custom ? ', yours' : ''}</span>
                        </span>
                        {multi && (
                          <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border transition-colors ${ticked ? 'border-plate bg-plate text-on-plate' : 'border-line text-transparent'}`} aria-hidden="true">
                            <Icon name="check" className="h-4 w-4" />
                          </span>
                        )}
                      </button>
                    </li>
                  )
                })}
                <li className="pt-2">
                  {visible.length === 0 && <p className="mb-3 text-sm text-mute">No exercise matches that.</p>}
                  <Button variant="quiet" onClick={() => { setDraft({ ...draft, name: search }); setCreating(true) }}>Create your own exercise</Button>
                </li>
              </ul>
            )}
          </Async>
          {multi && (
            <div className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-line bg-panel px-4 py-3">
              <span className="text-sm text-mute">{count ? `${plural(count, 'exercise')} on this day` : 'Tap exercises to add them'}</span>
              <Button onClick={onClose}>Done</Button>
            </div>
          )}
        </>
      )}
    </Sheet>
  )
}
