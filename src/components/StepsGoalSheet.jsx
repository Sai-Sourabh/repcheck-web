import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { useAuth } from '../store'
import SpringSheet from './SpringSheet'

const ROW = 44
const VALUES = Array.from({ length: (30000 - 2000) / 500 + 1 }, (_, i) => 2000 + i * 500)
const nearest = (v) => VALUES.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), VALUES[0])

/** Daily steps goal on a wheel, 500 steps a notch. Stored as the weekly goal (daily × 7). */
export default function StepsGoalSheet({ goal, onClose }) {
  const { user, setUser } = useAuth()
  const queryClient = useQueryClient()
  const wheel = useRef(null)
  const [value, setValue] = useState(nearest(goal))
  const last = useRef(value)

  useEffect(() => {
    if (wheel.current) wheel.current.scrollTop = VALUES.indexOf(nearest(goal)) * ROW
  }, [goal])

  const onScroll = () => {
    const i = Math.max(0, Math.min(VALUES.length - 1, Math.round(wheel.current.scrollTop / ROW)))
    const v = VALUES[i]
    if (v !== last.current) {
      last.current = v
      setValue(v)
      if (navigator.vibrate) navigator.vibrate(4)
    }
  }
  const step = (dir) => wheel.current?.scrollBy({ top: dir * ROW, behavior: 'smooth' })

  const save = useMutation({
    mutationFn: () => api.updateProfile({ weeklyWorkoutGoal: user?.weeklyWorkoutGoal ?? 3, weeklyStepsGoal: value * 7 }),
    onSuccess: (updated) => {
      if (updated) setUser(updated)
      queryClient.invalidateQueries({ queryKey: ['steps-week'] })
      queryClient.invalidateQueries({ queryKey: ['streaks'] })
      onClose()
    },
  })

  return (
    <SpringSheet open glass onClose={onClose} label="Daily steps goal">
      <h2 className="text-center text-lg font-semibold">Daily steps goal</h2>
      <div className="relative mx-auto mt-3 max-w-[280px]">
        <div className="pointer-events-none absolute inset-x-0 rounded-xl" style={{ top: ROW * 2, height: ROW, background: 'color-mix(in srgb, var(--color-heat-3) 18%, transparent)' }} />
        <div
          ref={wheel}
          role="listbox"
          aria-label="Daily steps goal"
          aria-activedescendant={`goal-${value}`}
          tabIndex={0}
          onScroll={onScroll}
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); step(1) }
            if (e.key === 'ArrowUp') { e.preventDefault(); step(-1) }
          }}
          className="goal-wheel relative overflow-y-scroll"
          style={{ height: ROW * 5, scrollSnapType: 'y mandatory', touchAction: 'pan-y', overscrollBehavior: 'contain' }}
        >
          <div style={{ height: ROW * 2 }} />
          {VALUES.map((v) => (
            <div
              key={v}
              id={`goal-${v}`}
              role="option"
              aria-selected={v === value}
              onClick={() => wheel.current?.scrollTo({ top: VALUES.indexOf(v) * ROW, behavior: 'smooth' })}
              className={`num flex items-center justify-center transition-[color,font-size] duration-150 ${v === value ? 'text-[26px] font-bold' : 'text-[19px] text-mute'}`}
              style={{ height: ROW, scrollSnapAlign: 'center', color: v === value ? 'var(--color-heat-3)' : undefined }}
            >
              {v.toLocaleString()}
            </div>
          ))}
          <div style={{ height: ROW * 2 }} />
        </div>
      </div>
      <p className="mt-2 text-center text-sm text-mute" aria-live="polite">{value.toLocaleString()} steps a day</p>
      {save.isError && <p className="mt-2 text-center text-sm text-down">Couldn't save. Try again.</p>}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" onClick={onClose} className="press h-12 rounded-full bg-plate-soft font-semibold">Cancel</button>
        <button type="button" onClick={() => save.mutate()} disabled={save.isPending} className="press h-12 rounded-full font-semibold text-white disabled:opacity-60" style={{ background: 'var(--color-heat-3)' }}>
          {save.isPending ? 'Saving…' : 'Save'}
        </button>
      </div>
    </SpringSheet>
  )
}
