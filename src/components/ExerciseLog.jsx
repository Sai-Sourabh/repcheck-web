import { useEffect, useRef, useState } from 'react'
import { setsLine } from '../api/progression'
import { canUnilateral, gripName } from '../api/variants'
import { plural, titleCase } from '../format'
import { cleanOf, filled, formBroke, holdOf, weightOf } from '../lib/logger'
import { useDraft, usePrefs, useUnit } from '../store'
import { fromKg, stepWeight, toKg } from '../units'
import AutoregTag from './AutoregTag'
import PickSheet from './PickSheet'
import { ROW } from './rows'
import SpringSheet from './SpringSheet'
import Stepper from './Stepper'
import { Button, Delta, Icon } from './ui'

const COLS = 'grid grid-cols-[1rem_minmax(0,1.35fr)_minmax(0,1fr)_3rem] items-center gap-2'
const typedKg = (text) => (text === '' ? '' : String(toKg(text)))
const shownKg = (kg) => (Number(kg) > 0 ? String(fromKg(kg)) : '')

/** What a tap on minus, plus or the keyboard does to one set, wherever it is edited. */
function useSetEdit(entry, index, read, exercise) {
  const { updateSet } = useDraft.getState()
  const set = entry.sets[index], shown = read.shown[index], reps = Number(shown.reps) || 0
  const put = (patch) => updateSet(entry.exerciseId, index, patch)
  const clean = set.cleanReps === '' || set.cleanReps == null ? reps : cleanOf({ ...shown, cleanReps: set.cleanReps })
  const hold = Number(shown.holdSeconds) || 0
  return {
    set, shown, reps, clean, put,
    kg: { value: shownKg(shown.weightKg), onType: (t) => put({ weightKg: typedKg(t) }), onStep: (by) => put({ weightKg: String(stepWeight(weightOf(shown), by, exercise?.equipment)) }) },
    rep: { value: shown.reps, whole: true, onType: (t) => put({ reps: t }), onStep: (by) => put({ reps: String(Math.max(1, reps + by)) }) },
    cleaned: { value: String(clean), whole: true, onType: (t) => put({ cleanReps: t }), onStep: (by) => put({ cleanReps: String(Math.max(0, Math.min(reps, clean + by))) }) },
    held: { value: String(hold || ''), whole: true, placeholder: '0', onType: (t) => put({ holdSeconds: t }), onStep: (by) => put({ holdSeconds: String(Math.max(0, hold + by * 5)) }) },
  }
}

/** One box of a set that isn't being filled in right now. */
function Cell({ children, small, tone }) {
  return (
    <span className={`num flex h-12 flex-col items-center justify-center rounded-xl border text-[17px] leading-5 ${tone}`}>
      {children}{small && <span className="text-[11px] leading-[13px] font-semibold">{small}</span>}
    </span>
  )
}

/** Change or delete a set: the same boxes, bigger. Every change is kept as you make it. */
function SetSheet({ entry, index, read, exercise, name, onClose }) {
  const { removeSet } = useDraft.getState()
  const unit = useUnit()
  const [grip, setGrip] = useState(false)
  const edit = useSetEdit(entry, index, read, exercise)
  const Box = ({ label, children }) => <div className="min-w-0"><p className="mb-1.5 text-center text-[13px] text-mute">{label}</p>{children}</div>
  return (
    <SpringSheet open onClose={onClose} label={`Set ${index + 1}`}>
      {(close) => (
        <>
          <p className="text-xl font-bold">Set {index + 1}</p>
          <p className="text-sm text-mute">{name}</p>
          <div className="mt-4 grid grid-cols-2 gap-x-2.5 gap-y-4">
            {Box({ label: `${read.bw ? '+ ' : ''}${titleCase(unit.toUpperCase())}${read.unilateral ? ' / side' : ''}`, children: <Stepper tall label="Weight" width="4.2rem" placeholder={read.bw ? 'BW' : unit} {...edit.kg} /> })}
            {Box({ label: read.unilateral ? 'Reps / side' : 'Reps', children: <Stepper tall label="Reps" width="3rem" {...edit.rep} /> })}
            {Box({ label: 'Clean reps', children: <Stepper tall label="Clean reps" width="3rem" {...edit.cleaned} /> })}
            {read.showHold && Box({ label: 'Seconds held', children: <Stepper tall label="Seconds held" width="3rem" {...edit.held} /> })}
          </div>
          {read.gripOptions.length > 0 && <Button variant="quiet" className="mt-4 w-full" onClick={() => setGrip(true)}>Grip: {gripName(read.grips[index]) || 'not chosen'}</Button>}
          <Button variant="ink" size="lg" className="mt-5 w-full" onClick={close}>Done</Button>
          <button type="button" onClick={() => { onClose(); removeSet(entry.exerciseId, index) }} className="press mx-auto mt-2 block h-12 px-4 font-semibold text-down">Delete set</button>
          {grip && <GripSheet read={read} index={index} onPick={(value) => edit.put({ grip: value })} onClose={() => setGrip(false)} />}
        </>
      )}
    </SpringSheet>
  )
}

const GripSheet = ({ read, index, onPick, onClose }) => (
  <PickSheet title={`Set ${index + 1} grip`} options={read.gripOptions.map(([value, label]) => ({ value, label }))} value={read.grips[index]} onPick={onPick} onClose={onClose} />
)

/** The settings of one exercise that most sets never need. */
function MoreSheet({ entry, exercise, read, name, onClose }) {
  const { updateExercise, removeExercise } = useDraft.getState()
  const row = 'press flex h-14 w-full items-center justify-between border-t border-line text-left text-[17px] font-semibold'
  return (
    <SpringSheet open onClose={onClose} label={name}>
      {(close) => (
        <>
          <p className="pb-3 text-xl font-bold">{name}</p>
          <button type="button" className={row} onClick={() => { updateExercise(entry.exerciseId, { hold: !read.showHold }); close() }}>{read.showHold ? 'No hold time' : 'Add hold time'}</button>
          {canUnilateral(exercise) && (
            <button type="button" className={row} aria-pressed={read.unilateral} onClick={() => { updateExercise(entry.exerciseId, { unilateral: !read.unilateral }); close() }}>
              One side at a time{read.unilateral && <Icon name="check" className="h-5 w-5" />}
            </button>
          )}
          <button type="button" className={`${row} text-down`} onClick={() => { onClose(); removeExercise(entry.exerciseId) }}>Remove exercise</button>
        </>
      )}
    </SpringSheet>
  )
}

/** The set you are on: the only row with minus and plus. */
function NowRow({ entry, index, read, exercise, broke, onTick }) {
  const unit = useUnit()
  const row = useRef(null)
  const edit = useSetEdit(entry, index, read, exercise)
  const { set, shown } = edit
  const ready = filled({ ...set, ...shown }, read.bw)
  const n = index + 1
  // Clear of the rest timer and the tab bar when the row before it was near the bottom.
  useEffect(() => { row.current?.scrollIntoView({ block: 'nearest' }) }, [index])
  return (
    <div ref={row} className="mt-2 scroll-mt-24 scroll-mb-44">
      <div className={COLS}>
        <span className="num text-base font-bold">{n}</span>
        <Stepper label={`Set ${n} ${read.bw ? 'extra ' : ''}weight in ${unit}${read.bw ? ', empty for bodyweight' : ''}`} width="3rem" steps={read.bw || weightOf(shown) > 0} placeholder={read.bw ? 'BW' : `Type ${unit}`} className={ready ? '' : 'border-ink'} {...edit.kg} />
        <Stepper label={`Set ${n} reps`} width="1.75rem" {...edit.rep} />
        <button type="button" aria-label={ready ? `Mark set ${n} done` : 'Type the weight first'} aria-pressed="false"
          onClick={() => (ready ? onTick(index) : row.current.querySelector('input').focus())}
          className={`press grid h-12 place-items-center rounded-xl ${ready ? 'bg-solid text-on-solid' : 'bg-field text-mute'}`}><Icon name="check" className="h-[22px] w-[22px]" /></button>
      </div>
      {broke && <Extra label="Clean reps"><Stepper label={`Set ${n} reps with good form`} width="1.75rem" {...edit.cleaned} /></Extra>}
      {read.showHold && <Extra label="Seconds held"><Stepper label={`Set ${n} seconds held`} width="1.75rem" {...edit.held} /></Extra>}
    </div>
  )
}
const Extra = ({ label, children }) => <div className={`mt-2 ${COLS}`}><span /><span className="text-right text-sm text-mute">{label}</span>{children}<span /></div>

function LastTime({ read, name, loading, reps }) {
  const known = read.lines.some((l) => l.own || l.guide)
  if (!known && loading) return null
  if (!known) {
    return (
      <div className="mx-4 mt-1 rounded-xl bg-chalk px-3 py-2.5 text-sm leading-5">
        <p className="font-semibold">First time</p>
        <p className="text-mute">{read.showHold && read.bw ? 'Hold it as long as your form is clean.' : read.bw ? `Aim for ${reps} clean reps.` : `Pick a weight you can do ${reps} clean reps with.`}</p>
      </div>
    )
  }
  return (
    <div className="mx-4 mt-1 rounded-xl bg-chalk px-3 py-2.5">
      {read.single ? <p className="num text-sm leading-5">Last time {read.lastLine}{read.unilateral && ' a side'}</p> : (
        <ul aria-label={`Last time, ${name}`}>
          {read.lines.map((l) => (
            <li key={l.key} className="num flex min-h-6 items-center gap-2 text-sm">
              <span className="w-[5.4rem] shrink-0 font-semibold">{gripName(l.grip) || 'No grip'}</span>
              <span className="min-w-0 flex-1">{l.own ? l.target?.last : l.guide ? <>First time <span className="text-mute">(before grips: {l.target?.last})</span></> : 'First time'}</span>
              {read.lines.length > 1 && l.live && <Delta direction={l.live.direction} pct={l.live.pct} />}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 rounded-lg bg-up-soft px-2.5 py-1.5 text-xs font-semibold text-up">By all means lift more if you can. Don't limit yourself, this is just a suggestion.</p>
    </div>
  )
}

/** The open exercise: a row per set, the same boxes in every row, and a tick to move on. */
export function ExerciseOpen({ entry, exercise, read, loading, startsHere, onFinished }) {
  const { updateSet, addSet, startRest } = useDraft.getState()
  const restSeconds = usePrefs((s) => s.restSeconds)
  const unit = useUnit()
  const card = useRef(null)
  const [broke, setBroke] = useState(null) // the set whose form broke
  const [editing, setEditing] = useState(null)
  const [more, setMore] = useState(false)
  const [grip, setGrip] = useState(false)
  const name = entry.label || exercise?.name || 'Exercise'
  const now = read.now
  // Moving on to another exercise brings it under the header. The first one is already there.
  useEffect(() => { if (!startsHere) card.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const tick = (index) => {
    const set = entry.sets[index], shown = read.shown[index]
    if (!filled({ ...set, ...shown }, read.bw)) return
    updateSet(entry.exerciseId, index, { ...shown, grip: read.grips[index], done: true })
    if (entry.sets.every((s, i) => i === index || s.done)) onFinished()
    setBroke(null)
    startRest(restSeconds)
  }
  const brokeHere = now >= 0 && (broke === now || (entry.sets[now].cleanReps ?? '') !== '')

  return (
    <section ref={card} aria-label={name} className="scroll-mt-24 overflow-hidden rounded-[22px] bg-panel">
      <div className="flex items-start gap-2 pt-2 pr-2 pl-4">
        <div className="min-w-0 flex-1 py-2.5">
          <h2 className="text-xl leading-6 font-bold">{name}</h2>
          {read.autoregulated && <div className="mt-1"><AutoregTag /></div>}
        </div>
        {read.live && <span className="flex h-11 items-center"><Delta direction={read.live.direction} pct={read.live.pct} /></span>}
        <button type="button" aria-label={`More for ${name}`} onClick={() => setMore(true)} className="press grid h-11 w-10 shrink-0 place-items-center text-mute">
          <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
        </button>
      </div>
      <LastTime read={read} name={name} loading={loading} reps={read.shown[0]?.reps || 10} />

      <div className="px-4 py-3">
        <div className={`${COLS} text-center text-xs leading-4 font-medium text-mute`} aria-hidden="true">
          <span /><span>{read.bw ? '+ ' : ''}{titleCase(unit.toUpperCase())}{read.unilateral && ' / side'}</span><span>Reps{read.unilateral && ' / side'}</span><span>Done</span>
        </div>
        {entry.sets.map((set, i) => {
          if (i === now) return <NowRow key={i} entry={entry} index={i} read={read} exercise={exercise} broke={brokeHere} onTick={tick} />
          const shown = read.shown[i], off = set.done && formBroke({ ...set, ...shown }, read.bw)
          const tone = !set.done ? 'border-line text-mute' : off ? 'border-same bg-same-soft text-ink font-semibold' : 'border-up bg-up-soft text-ink font-semibold'
          const weight = shownKg(shown.weightKg) || (read.bw ? 'BW' : '–'), held = read.showHold && holdOf(shown)
          return (
            <div key={i} className={`mt-2 ${COLS}`}>
              <span className="num text-base font-bold text-mute">{i + 1}</span>
              <button type="button" onClick={() => setEditing(i)} aria-label={`Set ${i + 1}, ${weight} by ${shown.reps}. Change or delete`} className="press col-span-2 grid grid-cols-subgrid">
                <Cell tone={tone} small={read.gripOptions.length > 0 && read.lines.length > 1 && gripName(read.grips[i])}>{weight}</Cell>
                <Cell tone={tone} small={off ? <span className="text-same">{cleanOf(set)} clean</span> : held ? `${held} s` : null}>{shown.reps}</Cell>
              </button>
              <button type="button" onClick={() => (set.done ? updateSet(entry.exerciseId, i, { done: false }) : tick(i))} aria-pressed={set.done} aria-label={`Mark set ${i + 1} ${set.done ? 'not done' : 'done'}`}
                className={`press grid h-12 place-items-center rounded-xl ${!set.done ? 'border border-line text-mute' : off ? 'bg-same text-chalk' : 'bg-up text-on-up'}`}>
                <Icon name="check" className="h-5 w-5" />
              </button>
            </div>
          )
        })}
      </div>
      <div className="flex flex-wrap gap-2 border-t border-line px-4 py-3">
        <Button variant="quiet" className="!px-3.5 !text-sm" onClick={() => addSet(entry.exerciseId)}>Add set</Button>
        {now >= 0 && <Button variant="quiet" className="!px-3.5 !text-sm" onClick={() => { updateSet(entry.exerciseId, now, { cleanReps: '' }); setBroke(brokeHere ? null : now) }}>{brokeHere ? 'Form was fine' : 'Form broke?'}</Button>}
        {now >= 0 && read.gripOptions.length > 0 && <Button variant="quiet" className="!px-3.5 !text-sm" onClick={() => setGrip(true)}>{gripName(read.grips[now]) || 'Pick a grip'}</Button>}
      </div>

      {editing != null && editing < entry.sets.length && <SetSheet entry={entry} index={editing} read={read} exercise={exercise} name={name} onClose={() => setEditing(null)} />}
      {more && <MoreSheet entry={entry} exercise={exercise} read={read} name={name} onClose={() => setMore(false)} />}
      {grip && now >= 0 && <GripSheet read={read} index={now} onPick={(value) => updateSet(entry.exerciseId, now, { grip: value })} onClose={() => setGrip(false)} />}
    </section>
  )
}

/** An exercise waiting its turn, or done: one line, a tap opens it. */
export function ExerciseClosed({ entry, exercise, read, onOpen }) {
  const last = read.lastLine || (read.lines[0]?.own ? setsLine(read.lines[0].own.sets.map((s) => ({ w: s.weightKg, r: s.reps, h: 0 }))) : '')
  return (
    <button type="button" onClick={onOpen} className={`press flex min-h-[60px] w-full items-center gap-3 px-4 py-2 text-left ${ROW}`}>
      <span className="min-w-0 flex-1">
        <span className={`block leading-5 font-semibold ${read.finished ? 'text-mute' : ''}`}>{entry.label || exercise?.name || 'Exercise'}</span>
        <span className="num mt-0.5 block text-[13px] leading-[18px] text-mute">
          {read.finished ? read.doneLine : read.done.length ? `${plural(entry.sets.length, 'set')}, ${read.done.length} done` : `${plural(entry.sets.length, 'set')}${last ? `, last ${last}` : ''}`}
        </span>
      </span>
      {read.finished && read.live && <Delta direction={read.live.direction} pct={read.live.pct} />}
      {read.finished && <Icon name="check" className="h-5 w-5 shrink-0 text-up" />}
    </button>
  )
}
