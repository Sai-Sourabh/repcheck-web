import { useMemo, useState } from 'react'
import { MUSCLES } from '../api/math'
import { byMuscle, focusLabel, matchesFocus } from '../api/splits'
import { titleCase } from '../format'
import { Icon, Input } from './ui'

/**
 * Every exercise for the day's focus as a grid of tick boxes, grouped by muscle.
 * Typing a search looks through every exercise instead.
 */
export default function TickGrid({ exercises, focus, selected, onToggle }) {
  const [search, setSearch] = useState('')
  const q = search.trim().toLowerCase()

  const groups = useMemo(() => {
    const list = exercises
      .filter((e) => (q ? e.name.toLowerCase().includes(q) : matchesFocus(e, focus)))
      .sort(byMuscle)
    const map = new Map()
    for (const e of list) {
      if (!map.has(e.muscleGroup)) map.set(e.muscleGroup, [])
      map.get(e.muscleGroup).push(e)
    }
    return [...map.entries()].sort((a, b) => MUSCLES.indexOf(a[0]) - MUSCLES.indexOf(b[0]))
  }, [exercises, q, focus])

  return (
    <div className="space-y-4">
      <Input type="search" placeholder="Search all exercises" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search all exercises" />
      {q && <p className="-mt-2 text-sm text-mute">Searching every exercise, not just {focus.length ? focusLabel(focus) : 'this day'}.</p>}
      {groups.length === 0 && <p className="text-sm text-mute">No exercise matches that. Use “Create your own” below.</p>}
      {groups.map(([muscle, list]) => (
        <fieldset key={muscle}>
          <legend className="mb-2 text-sm font-semibold text-mute">{titleCase(muscle)}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {list.map((exercise) => {
              const on = selected.has(exercise.id)
              return (
                <button key={exercise.id} type="button" role="checkbox" aria-checked={on} onClick={() => onToggle(exercise)}
                  className={`press flex min-h-14 items-start gap-2.5 rounded-lg border p-3 text-left transition-colors ${on ? 'border-plate bg-plate-soft' : 'border-line hover:border-mute'}`}>
                  <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded border transition-colors ${on ? 'border-plate bg-plate text-on-plate' : 'border-mute text-transparent'}`} aria-hidden="true">
                    <Icon name="check" className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold leading-snug">{exercise.name}</span>
                    <span className="block text-xs text-mute">{titleCase(exercise.equipment)}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </fieldset>
      ))}
    </div>
  )
}
