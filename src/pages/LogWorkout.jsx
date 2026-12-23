import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { useStartFromDay } from '../api/startDay'
import { nextTarget } from '../api/progression'
import { sinceBest } from '../api/trend'
import { setLine, useFlag } from '../components/Flag'
import { delta, effectiveReps, judgeTopV4, setScore, today, toppedOut, topSetOf, weightKey } from '../api/math'
import { canUnilateral, gripName, gripsFor, gripsToday, isUnilateral, lastByVariant, sidesOf, variantKey, variantLabel } from '../api/variants'
import AutoregTag from '../components/AutoregTag'
import { ask } from '../components/Confirm'
import PickSheet from '../components/PickSheet'
import { ROW, ROWS } from '../components/rows'
import { HOLD_EXERCISES } from '../api/catalog'
import { ago, clock, lifted, plural, setText, titleCase } from '../format'
import { useLastSets } from '../lib/lastSets'
import { useDraft, usePrefs, useUnit } from '../store'
import { stepKg } from '../units'
import WeightInput from '../components/WeightInput'
import { useBuilder } from '../lib/useBuilder'
import ExercisePicker, { useExercises } from '../components/ExercisePicker'
import { Async, Button, DateInput, Delta, Empty, Icon, Input, ListHead, Notice, PageTitle, Panel, PrBadge, Select } from '../components/ui'

const REST_CHOICES = [60, 90, 120, 180, 240]
// Bodyweight lifts: an empty weight means bodyweight, a number means extra plates.
const isBodyweight = (exercise) => exercise?.equipment === 'BODYWEIGHT' || HOLD_EXERCISES.has(exercise?.name)
const weightOf = (set) => (set.weightKg === '' || set.weightKg == null ? 0 : Number(set.weightKg))
const holdOf = (set) => (Number(set.holdSeconds) > 0 ? Number(set.holdSeconds) : 0)
const filled = (set, bw = false) => Number(set.reps) > 0 && (bw || set.weightKg !== '') && weightOf(set) >= 0
const cleanOf = (set) => effectiveReps(set.reps, set.cleanReps)
const formBroke = (set, bw = false) => filled(set, bw) && cleanOf(set) < Number(set.reps)
const scoreOf = (set) => setScore(weightOf(set), cleanOf(set), holdOf(set))
// Hold time shows for back extensions, planks and the like, or when the lifter turns it on.
const holdShown = (entry, exercise) => entry.hold ?? (HOLD_EXERCISES.has(exercise?.name) || entry.sets.some((s) => holdOf(s) > 0))

function useNow(active) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!active) return undefined
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [active])
  return now
}

// ------------------------------------------------------------ start screen

function StartScreen() {
  const builder = useBuilder()
  const templates = useQuery({ queryKey: ['templates'], queryFn: api.listTemplates })
  const { startFromDay, busy } = useStartFromDay()
  const start = useDraft((s) => s.start)

  return (
    <div className="space-y-4">
      <div>
        <PageTitle>Log a workout</PageTitle>
        <p className="mt-2 text-mute">Pick a day from one of your plans, or build the session as you go.</p>
      </div>
      <div className={ROWS}>
        <ListHead title="From a plan" />
        <Async query={templates} empty={<Panel><Empty title="No plans yet" action={<Link to="/plans"><Button variant="quiet">Create a plan</Button></Link>}>A plan saves your split so each day starts pre-filled.</Empty></Panel>}>
          {(data) => (
            <ul className={ROWS}>
              {data.flatMap((template) => template.days.map((day, index) => {
                const key = `${template.id}-${index}`
                return (
                  <li key={key} className={`flex items-center justify-between gap-3 px-4 py-3 ${ROW}`}>
                    <span className="min-w-0">
                      <span className="block font-semibold">{day.name}</span>
                      <span className="block truncate text-sm text-mute">{template.name}: {day.exercises.map((e) => e.exerciseName).join(', ') || 'no exercises yet'}</span>
                    </span>
                    <Button size="sm" disabled={busy !== null || day.exercises.length === 0} onClick={() => startFromDay(template, day, key)}>
                      {busy === key ? 'Starting' : 'Start'}
                    </Button>
                  </li>
                )
              }))}
            </ul>
          )}
        </Async>
      </div>
      {builder.on && <Link to="/build" className="block sm:inline-block"><Button variant="quiet" size="lg" className="w-full sm:mr-3 sm:w-auto">Build a workout</Button></Link>}
      <Button variant="ink" size="lg" className="w-full sm:w-auto" onClick={() => { start({}); useFlag.getState().show(setLine('first')) }}>Start an empty workout</Button>
    </div>
  )
}

// ---------------------------------------------------------- active session

/** Weighted lifts: like-for-like top set (judgeTopV4). Bodyweight: clean reps x hold, as before. */
function liveDelta(previous, doneSets, before, best, equipment) {
  const d = delta(before, best)
  const nowTop = topSetOf(doneSets.map((s) => ({ weightKg: weightOf(s), reps: cleanOf(s) })))
  const lastSets = previous.sets.map((s) => ({ weightKg: s.weightKg, reps: effectiveReps(s.reps, s.cleanReps) }))
  const lastTop = topSetOf(lastSets)
  if (!nowTop || nowTop.weightKg <= 0 || !lastTop || lastTop.weightKg <= 0) return d
  const repsAtWeight = new Map((previous.topSets || []).map((t) => [weightKey(t.weightKg), t.reps]))
  return { ...d, direction: judgeTopV4(lastTop, nowTop, repsAtWeight, toppedOut(lastSets), stepKg(lastTop.weightKg, equipment)) }
}

/** Lighter top set than last time but more reps: the lifter adjusted to the day. */
function wentLighterForMore(previous, doneSets) {
  const nowTop = topSetOf(doneSets.map((s) => ({ weightKg: weightOf(s), reps: cleanOf(s) })))
  const lastTop = topSetOf(previous.sets.map((s) => ({ weightKg: s.weightKg, reps: effectiveReps(s.reps, s.cleanReps) })))
  return !!nowTop && !!lastTop && nowTop.weightKg > 0 && nowTop.weightKg < lastTop.weightKg && nowTop.reps > lastTop.reps
}

function ExerciseBlock({ entry, exercise, previous }) {
  const { updateSet, updateExercise, addSet, removeSet, removeExercise, startRest } = useDraft.getState()
  const restSeconds = usePrefs((s) => s.restSeconds)
  const unit = useUnit()
  const Unit = titleCase(unit.toUpperCase())
  const bw = isBodyweight(exercise)
  const showHold = holdShown(entry, exercise)
  const counted = (set) => (showHold ? set : { ...set, holdSeconds: '' })

  // Every grip, and one side at a time, is its own lift: own last time, own target, own arrow.
  const gripOptions = gripsFor(exercise)
  const unilateral = isUnilateral(entry, exercise, previous)
  const grips = gripsToday(entry, exercise, previous)
  const showGrip = gripOptions.length > 0 && !unilateral
  const [picking, setPicking] = useState(null)
  const last = lastByVariant(previous)
  const variants = entry.sets.map((_, i) => ({ grip: grips[i], unilateral }))
  // Sets from before grips were logged guide the first session with a grip, but give no arrow.
  const ungripped = [...last.values()].every((v) => !v.grip) ? last.get(variantKey({ unilateral })) : null
  const lines = [...new Map(variants.map((v) => [variantKey(v), v]))].map(([key, v]) => {
    const own = last.get(key)
    const guide = own ? null : ungripped
    const doneSets = entry.sets.filter((s, i) => variantKey(variants[i]) === key && s.done && filled(s, bw))
    // The live arrow only credits clean reps (and holds), same as the saved result will.
    const best = Math.max(0, ...doneSets.map((s) => scoreOf(counted(s))))
    const before = own ? Math.max(0, ...own.sets.map((s) => setScore(s.weightKg, effectiveReps(s.reps, s.cleanReps), s.holdSeconds))) : null
    return {
      key, ...v, own, guide,
      live: own && best > 0 ? liveDelta(own, doneSets, before, best, exercise?.equipment) : null,
      autoregulated: own && best > 0 ? wentLighterForMore(own, doneSets) : false,
      // Today's target from last time (one more rep, or more weight once every set hits the top).
      target: own || guide ? nextTarget((own || guide).sets, { equipment: exercise?.equipment }) : null,
    }
  })
  const single = lines.length === 1 && !lines[0].grip ? lines[0] : null
  const autoregulated = lines.some((l) => l.autoregulated)
  const anyTarget = lines.some((l) => l.target)
  // Today's target for a set, shown as placeholders; ticking an empty set logs the target.
  const aimFor = (i) => {
    const key = variantKey(variants[i])
    const target = lines.find((l) => l.key === key)?.target
    const nth = variants.slice(0, i).filter((v) => variantKey(v) === key).length
    return target?.sets[Math.min(nth, target.sets.length - 1)]
  }
  const withAim = (set, i) => {
    const aim = aimFor(i)
    if (!aim) return set
    return {
      ...set,
      weightKg: set.weightKg === '' && aim.weightKg > 0 ? String(aim.weightKg) : set.weightKg,
      reps: set.reps === '' ? String(aim.reps) : set.reps,
      holdSeconds: (set.holdSeconds ?? '') === '' && aim.holdSeconds ? String(aim.holdSeconds) : set.holdSeconds,
    }
  }

  const toggle = (index, set) => {
    if (set.done) { updateSet(entry.exerciseId, index, { done: false }); return }
    const full = withAim(set, index)
    if (!filled(full, bw)) return
    updateSet(entry.exerciseId, index, { weightKg: full.weightKg, reps: full.reps, holdSeconds: full.holdSeconds, grip: grips[index], done: true })
    if (!set.done) startRest(restSeconds)
  }

  return (
    <Panel>
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <div className="min-w-0">
          <h2 className="text-[22px] leading-6 font-semibold">{entry.label || exercise?.name || 'Exercise'}</h2>
          <p className="mt-1 text-sm text-mute">
            {anyTarget || !lines.length
              ? null
              : single?.own
              ? `Last time (${ago(single.own.sessionDate)}): ${single.own.sets.map(setText).join(', ')}`
              : previous
              ? unilateral ? 'First time one side at a time.' : null
              : `First time logging this. ${titleCase(exercise?.muscleGroup)}.`}
          </p>
          {autoregulated && <div className="mt-1"><AutoregTag /></div>}
        </div>
        {single?.live && <Delta direction={single.live.direction} pct={single.live.pct} />}
      </div>

      {(anyTarget || (previous && !single)) && (
        <div className="mx-4 mt-3 rounded-xl bg-chalk px-3 py-2.5">
          {single ? <p className="num text-sm">Last time {single.target.last}{unilateral && ' a side'}</p> : (
            <>
              <p className="text-sm text-mute">Last time</p>
              <ul>
                {lines.map((l) => (
                  <li key={l.key} className="num mt-1 flex min-h-6 items-center gap-2 text-sm">
                    <span className="w-[5.4rem] shrink-0 font-semibold">{gripName(l.grip) || 'No grip'}</span>
                    <span className="min-w-0 flex-1">{l.own ? l.target?.last || l.own.sets.map(setText).join(', ') : l.guide ? <>First time <span className="text-mute">(before grips: {l.target?.last})</span></> : 'First time'}</span>
                    {l.live && <Delta direction={l.live.direction} pct={l.live.pct} />}
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="mt-2 rounded-lg bg-up-soft px-2.5 py-1.5 text-xs font-semibold text-up">By all means lift more if you can. Don't limit yourself, this is just a suggestion.</p>
        </div>
      )}

      <div className={`mt-3 grid items-center gap-x-2 gap-y-2 px-4 pb-2 ${showGrip
        ? showHold ? 'grid-cols-[0.8rem_2.8rem_minmax(0,1.35fr)_repeat(3,minmax(0,1fr))_2.2rem_1rem] !gap-x-1' : 'grid-cols-[0.8rem_2.9rem_minmax(0,1.3fr)_repeat(2,minmax(0,1fr))_2.6rem_1.25rem] !gap-x-1.5'
        : showHold ? 'grid-cols-[1.25rem_1fr_1fr_1fr_1fr_2.75rem_1.75rem] gap-x-1.5' : 'grid-cols-[1.25rem_1fr_1fr_1fr_2.75rem_1.75rem]'}`}>
        <span />
        {showGrip && <span className="text-xs font-medium text-mute">Grip</span>}
        <span className="text-xs font-medium text-mute">{bw ? `+ ${Unit}` : unilateral ? `${Unit} / side` : Unit}</span>
        <span className="text-xs font-medium text-mute">{unilateral ? 'Reps / side' : 'Reps'}</span>
        {showHold && <span className="text-xs font-medium text-mute">Hold s</span>}
        <span className="text-xs font-medium text-mute">{showGrip ? 'Clean' : 'Clean reps'}</span>
        <span className="text-xs font-medium text-mute">Done</span>
        <span />
        {entry.sets.map((set, index) => {
          const tone = `${!set.done ? '' : formBroke(set, bw) ? 'border-same bg-same-soft' : 'border-up bg-up-soft'} ${showGrip ? '!px-1.5 !text-[15px]' : ''}`
          const [kind, width] = (gripName(grips[index]) || '').split(' ')
          return (
            <div key={index} className="contents">
              <span className="num text-lg font-bold text-mute">{index + 1}</span>
              {showGrip && (
                <button type="button" onClick={() => setPicking(index)} aria-label={`Set ${index + 1} grip: ${gripName(grips[index]) || 'not chosen'}. Tap to change.`}
                  className="press grid h-11 place-content-center rounded-[10px] border border-line bg-chalk text-center text-[11px] leading-[14px] font-semibold">
                  {width ? <><span>{kind}</span><span>{width}</span></> : <span className="text-mute">Grip</span>}
                </button>
              )}
              <WeightInput value={set.weightKg} placeholder={aimFor(index)?.weightKg > 0 ? aimFor(index).weightKg : bw ? 'BW' : undefined}
                aria-label={bw ? `Set ${index + 1} extra weight in ${unit}, empty for bodyweight` : `Set ${index + 1} weight in ${unit}`}
                className={`!px-2 ${tone}`}
                onChange={(weightKg) => updateSet(entry.exerciseId, index, { weightKg })} />
              <Input type="number" inputMode="numeric" min="1" step="1" value={set.reps} placeholder={aimFor(index) ? String(aimFor(index).reps) : undefined} aria-label={`Set ${index + 1} reps`}
                className={`!px-2 ${tone}`}
                onChange={(e) => updateSet(entry.exerciseId, index, { reps: e.target.value })} />
              {showHold && (
                <Input type="number" inputMode="numeric" min="0" max="3600" step="1" value={set.holdSeconds ?? ''} placeholder={aimFor(index)?.holdSeconds ? String(aimFor(index).holdSeconds) : '0'}
                  aria-label={`Set ${index + 1} seconds held`} className={`!px-2 ${tone}`}
                  onChange={(e) => updateSet(entry.exerciseId, index, { holdSeconds: e.target.value })} />
              )}
              <Input type="number" inputMode="numeric" min="0" max={set.reps || undefined} step="1" value={set.cleanReps ?? ''}
                placeholder={set.reps || (aimFor(index) ? String(aimFor(index).reps) : 'all')} aria-label={`Set ${index + 1} reps with good form`}
                className={`!px-2 ${tone}`}
                onChange={(e) => updateSet(entry.exerciseId, index, { cleanReps: e.target.value })} />
              <button type="button" onClick={() => toggle(index, set)} aria-pressed={set.done}
                aria-label={`Mark set ${index + 1} ${set.done ? 'not done' : 'done'}`}
                className={`press grid h-10 ${showGrip ? 'w-full' : 'w-11'} place-items-center rounded-md border ${set.done ? 'border-up bg-up text-on-up' : 'border-line text-mute'} ${!set.done && !filled(withAim(set, index), bw) ? 'opacity-40' : ''}`}>
                <Icon name="check" />
              </button>
              <button type="button" onClick={() => removeSet(entry.exerciseId, index)} aria-label={`Remove set ${index + 1}`}
                className={`press grid h-10 ${showGrip ? 'w-full' : 'w-7'} place-items-center rounded-md text-mute hover:text-down`}>
                <Icon name="close" className="h-3.5 w-3.5" />
              </button>
            </div>
          )
        })}
      </div>
      <p className="px-4 pb-3 text-sm text-mute">
        {entry.sets.some((s) => formBroke(s, bw))
          ? 'Only clean reps count toward your arrow and PRs. All reps still count as volume.'
          : showHold && bw
            ? `Leave ${Unit} empty for bodyweight. Hold is seconds at the top of each rep; for a plank, 1 rep and the full time.`
            : bw
              ? `Leave ${Unit} empty for bodyweight, or put the extra plates you hold.`
              : 'Form broke before the last rep? Put the last good rep under Clean reps.'}
      </p>
      <div className="flex flex-wrap gap-2 border-t border-line px-4 py-3">
        <Button variant="quiet" size="sm" onClick={() => addSet(entry.exerciseId)}>Add set</Button>
        <Button variant="quiet" size="sm" aria-pressed={showHold} onClick={() => updateExercise(entry.exerciseId, { hold: !showHold })}>
          {showHold ? 'No hold time' : 'Add hold time'}
        </Button>
        {canUnilateral(exercise) && (
          <Button variant={unilateral ? 'primary' : 'quiet'} size="sm" className="!gap-1.5" aria-pressed={unilateral} onClick={() => updateExercise(entry.exerciseId, { unilateral: !unilateral })}>
            {unilateral && <Icon name="check" className="h-4 w-4" />}Unilateral
          </Button>
        )}
        <Button variant="danger" size="sm" onClick={() => removeExercise(entry.exerciseId)}>Remove exercise</Button>
      </div>
      {picking != null && picking < entry.sets.length && (
        <PickSheet title={`Set ${picking + 1} grip`} options={gripOptions.map(([value, label]) => ({ value, label }))} value={grips[picking]} onClose={() => setPicking(null)}
          onPick={(grip) => updateSet(entry.exerciseId, picking, { grip })} />
      )}
    </Panel>
  )
}

/** Which flag to show when the next set starts: the last set of an exercise gets its own line. */
function flagNextSet() {
  const { exercises } = useDraft.getState()
  const ex = exercises.find((e) => e.sets.some((x) => !x.done))
  if (!ex) return
  const left = ex.sets.filter((x) => !x.done).length
  useFlag.getState().show(setLine(left === 1 && ex.sets.length > 1 ? 'last' : 'set'))
}

function RestBar() {
  const restEndsAt = useDraft((s) => s.restEndsAt)
  const { startRest, stopRest } = useDraft.getState()
  const { restSeconds, setRestSeconds } = usePrefs()
  const now = useNow(!!restEndsAt)
  // Date.now() keeps the first frame exact; `now` only drives the once-a-second redraw.
  const left = restEndsAt ? (restEndsAt - Math.max(now, Date.now())) / 1000 : 0

  useEffect(() => {
    if (restEndsAt && left <= 0) {
      if (navigator.vibrate) navigator.vibrate([200, 100, 200])
      stopRest()
      flagNextSet()
    }
  }, [restEndsAt, left, stopRest])

  if (!restEndsAt || left <= 0) return null
  return (
    <div className="rest-bar material fixed bottom-[calc(80px+max(12px,env(safe-area-inset-bottom)))] left-1/2 z-30 w-[min(560px,calc(100%-24px))] -translate-x-1/2 rounded-2xl text-ink shadow-[0_10px_40px_-10px_rgba(0,0,0,0.45)] ring-1 ring-line" role="timer" aria-label="Rest timer">
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
        <span className="flex items-baseline gap-2">
          <span className="text-sm text-mute">Rest</span>
          <span className="num text-3xl leading-none font-bold">{clock(Math.ceil(left))}</span>
        </span>
        <span className="flex items-center gap-1.5">
          <Select title="Rest time" bare value={restSeconds} onChange={(e) => { setRestSeconds(Number(e.target.value)); startRest(Number(e.target.value)) }}
            className="num h-9 !gap-1.5 rounded-md border border-line px-2 text-sm font-semibold">
            {REST_CHOICES.map((s) => <option key={s} value={s}>{clock(s)}</option>)}
          </Select>
          <button type="button" className="press h-9 rounded-md border border-line px-2.5 text-sm font-semibold whitespace-nowrap" onClick={() => useDraft.setState({ restEndsAt: restEndsAt + 30000 })}>+30s</button>
          <button type="button" className="press h-9 rounded-md bg-solid px-3 text-sm font-semibold whitespace-nowrap text-on-solid" aria-label="Skip rest" onClick={() => { stopRest(); flagNextSet() }}>Skip<span className="max-[379px]:hidden"> rest</span></button>
        </span>
      </div>
    </div>
  )
}

function ActiveWorkout({ onFinished }) {
  useUnit()
  const draft = useDraft()
  const queryClient = useQueryClient()
  const exercises = useExercises()
  const now = useNow(true)
  const [picking, setPicking] = useState(false)
  const [date, setDate] = useState(today())
  const [error, setError] = useState(null)

  const ids = draft.exercises.map((e) => e.exerciseId)
  const previous = useLastSets(ids)
  const byId = useMemo(() => new Map((exercises.data || []).map((e) => [e.id, e])), [exercises.data])
  const previousById = useMemo(() => new Map((previous.data || []).map((p) => [p.exerciseId, p])), [previous.data])

  const doneSets = draft.exercises.flatMap((e) => {
    const exercise = byId.get(e.exerciseId)
    const bw = isBodyweight(exercise)
    const hold = holdShown(e, exercise)
    const unilateral = isUnilateral(e, exercise, previousById.get(e.exerciseId))
    const grips = gripsToday(e, exercise, previousById.get(e.exerciseId))
    return e.sets.map((s, i) => ({ ...s, exerciseId: e.exerciseId, bw, hold, unilateral, grip: grips[i], sides: sidesOf(unilateral, exercise?.equipment) }))
      .filter((s) => s.done && filled(s, bw))
  })
  const sloppyReps = doneSets.reduce((sum, s) => sum + Number(s.reps) - cleanOf(s), 0)
  const volume = doneSets.reduce((sum, s) => sum + weightOf(s) * Number(s.reps) * s.sides, 0)

  const finish = useMutation({
    mutationFn: () => api.createWorkout({
      name: draft.name || null,
      templateId: draft.templateId,
      sessionDate: date,
      durationMinutes: date === today() ? Math.max(1, Math.round((Date.now() - draft.startedAt) / 60000)) : null,
      sets: doneSets.map((s) => ({
        exerciseId: s.exerciseId, weightKg: weightOf(s), reps: Number(s.reps), restSeconds: null,
        cleanReps: formBroke(s, s.bw) ? cleanOf(s) : null,
        holdSeconds: s.hold && holdOf(s) > 0 ? holdOf(s) : null,
        grip: s.grip, unilateral: s.unilateral,
      })),
    }),
    onSuccess: (workout) => {
      draft.discard()
      // Refresh only what a workout changes; the exercise list, plans and profile stay as they are.
      const unchanged = new Set(['exercises', 'templates', 'me', 'body-weight', 'cardio', 'steps-week'])
      queryClient.invalidateQueries({ predicate: (q) => !unchanged.has(q.queryKey[0]) })
      onFinished(workout)
    },
    onError: (e) => setError(e.message),
  })

  const submit = () => {
    setError(null)
    if (doneSets.length === 0) {
      setError('Tick at least one completed set before finishing.')
      return
    }
    finish.mutate()
  }
  const discard = async () => {
    if (await ask({ title: 'Discard this workout?', message: 'Nothing will be saved.', action: 'Discard workout', cancel: 'Keep training' })) draft.discard()
  }

  return (
    <div className="space-y-4 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          <Input value={draft.name} onChange={(e) => draft.setName(e.target.value)} placeholder="Name this workout" aria-label="Workout name"
            className="num !h-12 !border-transparent !bg-transparent !px-0 !text-3xl font-bold hover:!border-line focus:!border-plate focus:!bg-field focus:!px-3" />
          <p className="mt-1 text-mute">
            <span className="num text-lg font-bold text-ink">{clock((now - draft.startedAt) / 1000)}</span> elapsed,{' '}
            <span className="font-semibold text-ink">{plural(doneSets.length, 'set')}</span>, <span className="font-semibold text-ink">{lifted(volume)}</span> lifted
            {sloppyReps > 0 && <>, <span className="font-semibold text-same">{sloppyReps} reps off form</span></>}
          </p>
        </div>
      </div>

      {draft.exercises.length === 0 && (
        <Panel><Empty title="Add your first exercise">Each set you tick starts the rest timer and updates the arrow.</Empty></Panel>
      )}
      {draft.exercises.map((entry) => (
        <ExerciseBlock key={entry.exerciseId} entry={entry} exercise={byId.get(entry.exerciseId)} previous={previousById.get(entry.exerciseId)} />
      ))}

      <Button variant="quiet" size="lg" className="w-full" onClick={() => setPicking(true)}>Add exercise</Button>

      <Panel className="space-y-3 p-4">
        <label className="flex flex-wrap items-center gap-3 text-sm font-medium text-mute">
          Workout date
          <DateInput title="Workout date" max={today()} value={date} onChange={setDate} className="!w-auto" />
        </label>
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex flex-wrap gap-2">
          <Button size="lg" onClick={submit} disabled={finish.isPending}>{finish.isPaused ? 'Waiting for signal' : finish.isPending ? 'Saving' : 'Finish workout'}</Button>
          <Button variant="danger" size="lg" onClick={discard}>Discard</Button>
        </div>
      </Panel>

      {picking && (
        <ExercisePicker exclude={ids} focus={draft.focus || []} onClose={() => setPicking(false)}
          onPick={(exercise) => { draft.addExercise(exercise.id); setPicking(false) }} />
      )}
      <RestBar />
    </div>
  )
}

// ----------------------------------------------------------------- summary

/** Round sticker for a workout with PRs, turning slowly like the badge on a record sleeve. */
function RecordSticker({ count }) {
  const text = `${count === 1 ? 'NEW PERSONAL RECORD' : `${count} NEW RECORDS`} · ${count === 1 ? 'NEW PERSONAL RECORD' : `${count} NEW RECORDS`} · `
  return (
    <div className="stamp relative grid h-24 w-24 shrink-0 place-items-center rounded-full bg-plate text-on-plate md:h-28 md:w-28" aria-hidden="true">
      <svg viewBox="0 0 100 100" className="spin-slow absolute inset-0 h-full w-full">
        <defs><path id="sticker-ring" d="M50 50 m-36 0 a36 36 0 1 1 72 0 a36 36 0 1 1 -72 0" /></defs>
        <text fontSize="10" fontWeight="700" fill="currentColor" fontFamily="var(--font-display)">
          {/* Stretched to exactly one lap (2 x pi x 36) so the ends meet without overlapping. */}
          <textPath href="#sticker-ring" textLength="224" lengthAdjust="spacing">{text}</textPath>
        </text>
      </svg>
      <span className="num text-3xl font-extrabold">PR</span>
    </div>
  )
}

/** Rows land 70ms apart at first, then closer, so a long list doesn't drag. */
const revealDelay = (i) => Math.round(70 * i - 3 * i * i > 0 ? Math.min(70 * i - 3 * i * i, 420) : 0)

function Summary({ workout, onDone }) {
  useUnit()
  const prs = workout.exercises.filter((e) => e.pr).length
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <PageTitle>Workout saved</PageTitle>
          <p className="mt-2 text-mute">
            {lifted(workout.totalVolumeKg)} lifted across {plural(new Set(workout.exercises.map((e) => e.exerciseId)).size, 'exercise')}
            {prs > 0 ? `, with ${plural(prs, 'personal record')}.` : '.'}
          </p>
        </div>
        {prs > 0 && <RecordSticker count={prs} />}
      </div>
      <ul className={ROWS}>
        {workout.exercises.map((e, i) => (
          <li key={e.exerciseId + variantKey(e)} className={`reveal-row flex items-center justify-between gap-3 px-4 py-3 ${ROW}`}
            style={{ animationDelay: `${revealDelay(i)}ms` }}>
            <span className="min-w-0">
              <span className="block truncate font-semibold">{e.exerciseName}{e.pr && <PrBadge stamp />}</span>
              <span className="block text-sm text-mute">{variantLabel(e) && <span className="font-medium text-ink">{variantLabel(e)} </span>}{e.sets.map(setText).join(', ')}</span>
              {sinceBest(e) && <span className={`block text-sm font-medium ${e.deltaDirection === 'HOLD' ? 'text-same' : 'text-mute'}`}>{sinceBest(e)}</span>}
              {e.formPct != null && e.formPct < 100 && (
                <span className="block text-sm font-medium text-same">Form held for {Math.round(e.formPct)}% of reps. Only clean reps count.</span>
              )}
            </span>
            <span className="reveal-chip" style={{ animationDelay: `${revealDelay(i) + 140}ms` }}>
              <Delta direction={e.deltaDirection} pct={e.deltaPct} size="lg" />
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Link to="/"><Button size="lg">Back to today</Button></Link>
        <Button variant="quiet" size="lg" onClick={onDone}>Log another</Button>
      </div>
    </div>
  )
}

export default function LogWorkout() {
  const active = useDraft((s) => s.active)
  const [saved, setSaved] = useState(null)
  if (active) return <ActiveWorkout onFinished={setSaved} />
  if (saved) return <Summary workout={saved} onDone={() => setSaved(null)} />
  return <StartScreen />
}
