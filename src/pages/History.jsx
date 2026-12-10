import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { kg, plural, setText, shortDate } from '../format'
import Blade from '../components/Blade'
import WorkoutStats from '../components/WorkoutStats'
import { Async, Button, Delta, Empty, Icon, Loading, Notice, PageTitle, Panel, PrBadge } from '../components/ui'

const PAGE = 15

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
                <li key={e.exerciseId} className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block font-semibold">{e.exerciseName}{e.pr && <PrBadge />}</span>
                    <span className="block text-sm text-mute">{e.sets.map(setText).join(', ')}</span>
                    {e.bestOneRm > 0 && (
                      <span className="block text-sm text-mute">
                        Est. 1RM {kg(e.bestOneRm)}{e.formPct != null && e.formPct < 100 ? `, form held for ${Math.round(e.formPct)}% of reps` : ''}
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
              onClick={() => window.confirm('Delete this workout? Arrows and volume are recalculated without it.') && remove.mutate()}>
              Delete workout
            </Button>
          </>
        )}
      </Async>
    </div>
  )
}

export default function History() {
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
      <Panel>
        {pages.isPending && <Loading />}
        {pages.isError && <div className="p-4"><Notice tone="error">{pages.error.message}</Notice></div>}
        {pages.isSuccess && items.length === 0 && (
          <Empty title="Nothing logged yet" action={<Link to="/log"><Button>Log a workout</Button></Link>} />
        )}
        <ul>
          {items.map((w) => (
            <li key={w.id} className="border-b border-line last:border-0">
              <button type="button" aria-expanded={open === w.id} onClick={() => setOpen(open === w.id ? null : w.id)}
                className="block w-full px-5 py-4 text-left transition-colors hover:bg-chalk/60 active:bg-chalk/60">
                <span className="flex items-center justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block truncate text-[17px] font-semibold tracking-[-0.01em]">{w.name || 'Workout'}</span>
                    <span className="mt-0.5 block truncate text-[13px] text-mute">{shortDate(w.sessionDate)}</span>
                  </span>
                  {/* green = lifts that went up, red = lifts that went down; PRs show inside the workout */}
                  <span className="flex items-center gap-1.5">
                    {w.upCount > 0 && <Blade direction="UP" text={String(w.upCount)} compact />}
                    {w.downCount > 0 && <Blade direction="DOWN" text={String(w.downCount)} compact />}
                  </span>
                </span>
                <WorkoutStats sets={w.setCount} volumeKg={w.totalVolumeKg} minutes={w.durationMinutes} best={items.length > 2 && w.totalVolumeKg === topVolume} />
              </button>
              {open === w.id && <Detail id={w.id} />}
            </li>
          ))}
        </ul>
      </Panel>
      {pages.hasNextPage && (
        <Button variant="quiet" onClick={() => pages.fetchNextPage()} disabled={pages.isFetchingNextPage}>
          {pages.isFetchingNextPage ? 'Loading' : 'Show older workouts'}
        </Button>
      )}
    </div>
  )
}
