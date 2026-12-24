import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { DEMO, api } from '../api'
import { useStartFromDay } from '../api/startDay'
import { sinceBest } from '../api/trend'
import { setLine, useFlag } from '../components/Flag'
import { today } from '../api/math'
import { sidesOf, variantKey, variantLabel } from '../api/variants'
import { ask } from '../components/Confirm'
import { ROW, ROWS } from '../components/rows'
import { clock, lifted, plural, setText } from '../format'
import { savedLastSets, useLastSets } from '../lib/lastSets'
import { cleanOf, filled, formBroke, holdOf, readExercise, weightOf } from '../lib/logger'
import { useDraft, usePrefs, useUnit } from '../store'
import { useBuilder } from '../lib/useBuilder'
import ExercisePicker, { useExercises } from '../components/ExercisePicker'
import { ExerciseClosed, ExerciseOpen } from '../components/ExerciseLog'
import SpringSheet from '../components/SpringSheet'
import { Async, Button, DateInput, Delta, Empty, Field, Input, ListHead, Notice, PageTitle, Panel, PrBadge, Select } from '../components/ui'

const REST_CHOICES = [60, 90, 120, 180, 240]
const NEW_SETS = 3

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

/** The last look before saving: what counts, the name, the date. Throwing it away sits apart from Finish. */
function FinishSheet({ done, total, date, setDate, finish, error, onClose }) {
  const { name, setName, discard } = useDraft()
  const left = total - done
  const drop = async (close) => {
    if (await ask({ title: 'Discard this workout?', message: 'Nothing will be saved.', action: 'Discard workout', cancel: 'Keep training' })) discard()
    else close()
  }
  return (
    <SpringSheet open onClose={onClose} label="Finish workout">
      {(close) => (
        <>
          <p className="text-xl font-bold">{done ? 'Finish the workout?' : 'Nothing to save yet'}</p>
          <p className="mt-1 text-mute">
            {!done ? 'Tick a set first.' : left ? `${done} of ${plural(total, 'set')} done. The ${left === 1 ? 'one' : left} you didn't tick won't be saved.` : `All ${plural(done, 'set')} done.`}
          </p>
          <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] gap-3">
            <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Workout" aria-label="Workout name" /></Field>
            <div><p className="mb-1 text-sm font-medium text-mute">Date</p><DateInput title="Workout date" max={today()} value={date} onChange={setDate} /></div>
          </div>
          {error && <div className="mt-3"><Notice tone="error">{error}</Notice></div>}
          {done > 0 && <Button variant="ink" size="lg" className="mt-5 w-full" onClick={() => finish.mutate()} disabled={finish.isPending}>{finish.isPaused ? 'Waiting for signal' : finish.isPending ? 'Saving' : 'Finish workout'}</Button>}
          <Button variant="quiet" size="lg" className="mt-2 w-full" onClick={close}>Keep training</Button>
          <button type="button" onClick={() => drop(close)} className="press mx-auto mt-3 block h-12 px-4 font-semibold text-down">Discard workout</button>
        </>
      )}
    </SpringSheet>
  )
}

function ActiveWorkout({ onFinished }) {
  useUnit()
  const draft = useDraft()
  const queryClient = useQueryClient()
  const exercises = useExercises()
  const now = useNow(true)
  const [picking, setPicking] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [date, setDate] = useState(today())
  const [error, setError] = useState(null)
  const [chosen, setChosen] = useState(null) // the exercise you opened; null follows the plan's order
  const [moved, setMoved] = useState(false)

  const ids = draft.exercises.map((e) => e.exerciseId)
  const previous = useLastSets(ids)
  const byId = useMemo(() => new Map((exercises.data || []).map((e) => [e.id, e])), [exercises.data])
  const previousById = useMemo(() => new Map((previous.data || []).map((p) => [p.exerciseId, p])), [previous.data])
  const blocks = draft.exercises.map((entry) => {
    const exercise = byId.get(entry.exerciseId)
    return { entry, exercise, read: readExercise(entry, exercise, previousById.get(entry.exerciseId)) }
  })
  // One exercise is open: the one you tapped, else the next with sets left, else the last.
  const open = blocks.find((b) => b.entry.exerciseId === chosen) || blocks.find((b) => !b.read.finished) || blocks.at(-1)
  const openId = open?.entry.exerciseId
  const show = (id) => { setMoved(true); setChosen(id) }

  const doneSets = blocks.flatMap(({ entry, exercise, read }) => entry.sets
    .map((s, i) => ({ ...s, exerciseId: entry.exerciseId, bw: read.bw, hold: read.showHold, unilateral: read.unilateral, grip: read.grips[i], sides: sidesOf(read.unilateral, exercise?.equipment) }))
    .filter((s) => s.done && filled(s, read.bw)))
  const total = draft.exercises.reduce((sum, e) => sum + e.sets.length, 0)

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

  return (
    <div className="pb-24">
      {/* Finish stays in reach however far you scroll. */}
      <header className={`sticky top-0 z-20 -mx-4 -mt-4 flex items-center gap-3 bg-chalk px-4 pb-3 ${DEMO ? 'pt-4' : 'pt-[calc(env(safe-area-inset-top)+16px)]'} md:-mx-8 md:px-8`}>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[26px] leading-7 font-bold">{draft.name || 'Workout'}</h1>
          <p className="num mt-0.5 text-sm leading-[18px] text-mute"><span className="font-bold text-ink">{clock((now - draft.startedAt) / 1000)}</span><span className="ml-2">{doneSets.length} of {plural(total, 'set')}</span></p>
        </div>
        <Button variant="quiet" className="!h-11 !px-5 !font-bold" onClick={() => { setError(null); setFinishing(true) }}>Finish</Button>
      </header>

      <div className={ROWS}>
        {blocks.length === 0 && <Panel><Empty title="Add your first exercise">Pick one, then tick each set as you do it.</Empty></Panel>}
        {blocks.map((b) => (b.entry.exerciseId === openId
          ? <ExerciseOpen key={openId} {...b} loading={previous.isPending} startsHere={!moved && doneSets.length === 0} onFinished={() => setChosen(null)} />
          : <ExerciseClosed key={b.entry.exerciseId} {...b} onOpen={() => show(b.entry.exerciseId)} />))}
        <Button variant="quiet" size="lg" className="w-full !bg-panel" onClick={() => setPicking(true)}>Add exercise</Button>
      </div>

      {picking && (
        <ExercisePicker exclude={ids} focus={draft.focus || []} onClose={() => setPicking(false)}
          onPick={(exercise) => {
            // As many sets as last time, when this phone knows it.
            const count = savedLastSets(queryClient, [exercise.id])[0]?.sets.length || NEW_SETS
            draft.addExercise(exercise.id, Array.from({ length: count }, () => ({ weightKg: '', reps: '', cleanReps: '', holdSeconds: '', done: false })))
            show(exercise.id); setPicking(false)
          }} />
      )}
      {finishing && <FinishSheet done={doneSets.length} total={total} date={date} setDate={setDate} finish={finish} error={error} onClose={() => setFinishing(false)} />}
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
