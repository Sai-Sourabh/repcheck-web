import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { num, plural, setText, shortDate, weight } from '../format'
import { fromKg } from '../units'
import { useUnit } from '../store'
import Blade from '../components/Blade'
import { ROW, ROWS } from '../components/rows'
import { ask } from '../components/Confirm'
import { liftedLike } from '../api/liftedLike'
import { sinceBest } from '../api/trend'
import { parseIso } from '../api/math'
import { variantKey, variantLabel } from '../api/variants'
import { Async, Button, Delta, Empty, Icon, Loading, Notice, PageTitle, Panel, PrBadge } from '../components/ui'

const PAGE = 15

const duration = (m) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`)

function Detail({ id }) {
  const queryClient = useQueryClient()
  const workout = useQuery({ queryKey: ['workout', id], queryFn: () => api.getWorkout(id) })
  const remove = useMutation({ mutationFn: () => api.deleteWorkout(id), onSuccess: () => queryClient.invalidateQueries() })

  return (
    <div className="border-t border-line bg-chalk/50 px-4 py-3">
      <Async query={workout}>
        {(data) => (
          <>
            <ul className="space-y-3">
              {data.exercises.map((e) => (
                <li key={e.exerciseId + variantKey(e)} className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block font-semibold">{e.exerciseName}{e.pr && <PrBadge />}</span>
                    <span className="block text-sm text-mute">{variantLabel(e) && <span className="font-medium text-ink">{variantLabel(e)} </span>}{e.sets.map(setText).join(', ')}</span>
                    {sinceBest(e) && <span className={`block text-sm font-medium ${e.deltaDirection === 'HOLD' ? 'text-same' : 'text-mute'}`}>{sinceBest(e)}</span>}
                    {e.bestOneRm > 0 && (
                      <span className="block text-sm text-mute">
                        Est. 1RM {weight(e.bestOneRm)}{e.formPct != null && e.formPct < 100 ? `, form held for ${Math.round(e.formPct)}% of reps` : ''}
                      </span>
                    )}
                  </span>
                  <Delta direction={e.deltaDirection} pct={e.deltaPct} />
                </li>
              ))}
            </ul>
            {data.notes && <p className="mt-3 text-sm text-mute">{data.notes}</p>}
            {remove.isError && <div className="mt-3"><Notice tone="error">{remove.error.message}</Notice></div>}
            <Button variant="danger" size="sm" className="mt-4" disabled={remove.isPending}
              onClick={async () => { if (await ask({ title: 'Delete this workout?', message: 'Arrows and volume are recalculated without it.', action: 'Delete workout' })) remove.mutate() }}>
              Delete workout
            </Button>
          </>
        )}
      </Async>
    </div>
  )
}

export default function History() {
  const unit = useUnit()
  const [open, setOpen] = useState(null)
  const pages = useInfiniteQuery({
    queryKey: ['workouts'],
    queryFn: ({ pageParam }) => api.listWorkouts(pageParam, PAGE),
    initialPageParam: 0,
    getNextPageParam: (last) => ((last.page + 1) * last.size < last.total ? last.page + 1 : undefined),
  })
  const items = pages.data?.pages.flatMap((p) => p.items) || []
  const total = pages.data?.pages[0]?.total ?? 0
  const topVolume = Math.max(0, ...items.map((w) => w.totalVolumeKg || 0))

  return (
    <div className="space-y-4">
      <div>
        <PageTitle>History</PageTitle>
        <p className="mt-2 text-mute">{total ? `${plural(total, 'workout')} logged. Tap one to see every set.` : 'Every workout you finish lands here.'}</p>
      </div>
      {pages.isPending && <Panel><Loading /></Panel>}
      {pages.isError && <Panel className="p-4"><Notice tone="error">{pages.error.message}</Notice></Panel>}
      {pages.isSuccess && items.length === 0 && (
        <Panel><Empty title="Nothing logged yet" action={<Link to="/log"><Button>Log a workout</Button></Link>} /></Panel>
      )}
      <ul className={ROWS}>
        {items.map((w) => {
          const date = parseIso(w.sessionDate)
          const best = items.length > 2 && w.totalVolumeKg === topVolume
          return (
            <li key={w.id} className={`overflow-hidden ${ROW}`}>
              <button type="button" aria-expanded={open === w.id} onClick={() => setOpen(open === w.id ? null : w.id)}
                className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-chalk/60 active:bg-chalk/60">
                <span className="w-12 shrink-0 rounded-xl bg-chalk py-1.5 text-center" aria-hidden="true">
                  <span className="num block text-[20px] leading-6 font-bold">{date.getDate()}</span>
                  <span className="block text-[11px] text-mute">{date.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-semibold tracking-[-0.01em]">{w.name || 'Workout'}</span>
                  <span className="sr-only">{shortDate(w.sessionDate)}. </span>
                  <span className="num mt-0.5 block truncate text-[13px] text-mute">
                    {plural(w.setCount, 'set')} · {num(fromKg(w.totalVolumeKg), 0)} {unit}{w.durationMinutes ? ` · ${duration(w.durationMinutes)}` : ''}
                  </span>
                  {liftedLike(w.totalVolumeKg) && (
                    <span className="mt-0.5 block truncate text-[12px] text-mute">
                      {best && <span className="mr-1.5 inline-block h-1.5 w-1.5 -translate-y-px rounded-full bg-up align-middle" aria-label="Most volume" />}
                      {liftedLike(w.totalVolumeKg)}
                    </span>
                  )}
                </span>
                {/* green = lifts with a new best, red = lifts down two sessions in a row; PRs show inside the workout */}
                <span className="flex shrink-0 items-center gap-1.5">
                  {w.upCount > 0 && <Blade direction="UP" text={String(w.upCount)} compact />}
                  {w.downCount > 0 && <Blade direction="DOWN" text={String(w.downCount)} compact />}
                </span>
              </button>
              {open === w.id && <div className="border-t border-line"><Detail id={w.id} /></div>}
            </li>
          )
        })}
      </ul>
      {pages.hasNextPage && (
        <Button variant="quiet" onClick={() => pages.fetchNextPage()} disabled={pages.isFetchingNextPage}>
          {pages.isFetchingNextPage ? 'Loading' : 'Show older workouts'}
        </Button>
      )}
    </div>
  )
}
