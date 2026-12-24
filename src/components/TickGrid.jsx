import { useMemo, useState } from 'react'
import { EQUIPMENT, equipmentLabel } from '../api/catalog'
import { focusLabel, matchesFocus, muscleOrder, shortName } from '../api/splits'
import { titleCase } from '../format'
import { KIT_GROUPS, findExercises } from '../lib/findExercises'
import { Icon, Input } from './ui'

const MACHINES = KIT_GROUPS[0]
const eqIndex = (e) => { const i = EQUIPMENT.indexOf(e); return i === -1 ? EQUIPMENT.length : i }

/**
 * The day's exercises as tick boxes: one block per muscle, split by equipment.
 * Typing a search looks through every exercise. The equipment chips hide what your gym doesn't have.
 */
export default function TickGrid({ exercises, focus, selected, onToggle }) {
  const [search, setSearch] = useState('')
  const [tapped, setEquipment] = useState('')
  const order = useMemo(() => muscleOrder(focus), [focus])
  const [open, setOpen] = useState(() => new Set([order[0]]))
  const q = search.trim()
  const type = (text) => {
    if (!q !== !text.trim()) setEquipment('') // a new search looks through everything
    setSearch(text)
  }

  const pool = useMemo(() => (q ? findExercises(exercises, q, focus).map((r) => r.exercise) : exercises.filter((e) => matchesFocus(e, focus))), [exercises, q, focus])
  const equipmentHere = useMemo(() => {
    const kinds = [...new Set(pool.map((e) => e.equipment))].sort((a, b) => eqIndex(a) - eqIndex(b))
    return kinds.filter((eq) => MACHINES.kit.includes(eq)).length > 1 ? [MACHINES.id, ...kinds] : kinds
  }, [pool])
  const equipment = equipmentHere.includes(tapped) ? tapped : '' // the button is gone when the search left none of it

  const blocks = useMemo(() => {
    const shown = pool.filter((e) => !equipment || e.equipment === equipment || (equipment === MACHINES.id && MACHINES.kit.includes(e.equipment)))
    // A search puts the muscle with the best match on top.
    const first = q ? [...new Set([...shown.map((e) => e.muscleGroup), ...order])] : order
    return first
      .map((muscle) => {
        const list = shown.filter((e) => e.muscleGroup === muscle)
        const sections = [...new Set(list.map((e) => e.equipment))].sort((a, b) => eqIndex(a) - eqIndex(b))
          .map((eq) => [eq, list.filter((e) => e.equipment === eq).sort((a, b) => a.name.localeCompare(b.name))])
        return { muscle, total: list.length, sections, picked: exercises.filter((e) => e.muscleGroup === muscle && selected.has(e.id)).length }
      })
      .filter((b) => b.total > 0)
  }, [pool, equipment, order, exercises, selected, q])

  const toggleBlock = (muscle) => setOpen((prev) => {
    const next = new Set(prev)
    next.has(muscle) ? next.delete(muscle) : next.add(muscle)
    return next
  })
  const allOpen = !!q || blocks.length === 1

  return (
    <div className="space-y-3">
      <Input type="search" placeholder="Search all exercises" value={search} onChange={(e) => type(e.target.value)} aria-label="Search all exercises" />
      {q && <p className="-mt-1 text-sm text-mute">Searching every exercise, not just {focus.length ? focusLabel(focus) : 'this day'}.</p>}

      {equipmentHere.length > 1 && (
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1" role="group" aria-label="Equipment">
          {['', ...equipmentHere].map((eq) => {
            const on = equipment === eq
            return (
              <button key={eq || 'any'} type="button" aria-pressed={on} onClick={() => setEquipment(eq)}
                className={`press h-9 shrink-0 rounded-full border px-3 text-sm font-semibold ${on ? 'border-solid bg-solid text-on-solid' : 'border-line text-mute'}`}>
                {eq === MACHINES.id ? MACHINES.label : eq ? equipmentLabel(eq) : 'Any equipment'}
              </button>
            )
          })}
        </div>
      )}

      {blocks.length === 0 && <p className="text-sm text-mute">No exercise matches that. Use “Create your own” below.</p>}

      {blocks.map(({ muscle, total, sections, picked }) => {
        const expanded = allOpen || open.has(muscle)
        return (
          <section key={muscle} className="overflow-hidden rounded-lg border border-line">
            <h4>
              <button type="button" aria-expanded={expanded} onClick={() => toggleBlock(muscle)} disabled={allOpen}
                className="flex w-full items-center justify-between gap-3 px-3 py-3 text-left hover:bg-chalk/40 disabled:cursor-default">
                <span className="flex items-baseline gap-2">
                  <span className="text-lg font-semibold">{titleCase(muscle)}</span>
                  <span className="text-sm text-mute">{total}</span>
                </span>
                <span className="flex items-center gap-2">
                  {picked > 0 && <span className="rounded-full bg-plate px-2 py-0.5 text-xs font-bold text-on-plate">{picked} picked</span>}
                  {!allOpen && <Icon name="chevron" className={`h-5 w-5 text-mute transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} />}
                </span>
              </button>
            </h4>
            {expanded && (
              <div className="space-y-3 border-t border-line p-3">
                {sections.map(([eq, list]) => (
                  <fieldset key={eq}>
                    <legend className="mb-1.5 text-xs font-semibold text-mute">{equipmentLabel(eq)}</legend>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
                      {list.map((exercise) => {
                        const on = selected.has(exercise.id)
                        return (
                          <button key={exercise.id} type="button" role="checkbox" aria-checked={on} aria-label={exercise.name} onClick={() => onToggle(exercise)}
                            className={`press flex min-h-12 items-center gap-2 rounded-md border px-2.5 py-2 text-left transition-colors ${on ? 'border-plate bg-plate-soft' : 'border-line hover:border-mute'}`}>
                            <span className={`grid h-5 w-5 shrink-0 place-items-center rounded border transition-colors ${on ? 'border-plate bg-plate text-on-plate' : 'border-mute text-transparent'}`} aria-hidden="true">
                              <Icon name="check" className="h-3.5 w-3.5" />
                            </span>
                            <span className="text-sm font-semibold leading-snug">{shortName(exercise)}</span>
                          </button>
                        )
                      })}
                    </div>
                  </fieldset>
                ))}
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}
