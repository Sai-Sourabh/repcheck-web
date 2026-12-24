import Blade from './Blade'
import DateSheet from './DateSheet'
import PickSheet from './PickSheet'
import { springSheetOpen } from './SpringSheet'
import { Children, useEffect, useRef, useState } from 'react'
import { addDays, today } from '../api/math'
import { dayMonth, num, shortDate } from '../format'

export function Panel({ className = '', children, ...rest }) {
  return (
    <section className={`rounded-[22px] bg-panel ${className}`} {...rest}>
      {children}
    </section>
  )
}

export function PanelHead({ title, hint, action }) {
  return (
    <div className="flex items-end justify-between gap-3 px-4 pt-4 pb-3">
      <div className="min-w-0">
        <h2 className="text-xl leading-6 font-bold">{title}</h2>
        {hint && <p className="mt-1 text-sm text-mute">{hint}</p>}
      </div>
      {action}
    </div>
  )
}

/** Title of a list whose rows are cards, so it sits on the page itself. */
export function ListHead({ title, hint }) {
  return (
    <div className="pt-3 pb-1">
      <h2 className="text-xl leading-6 font-bold">{title}</h2>
      {hint && <p className="mt-1 text-sm text-mute">{hint}</p>}
    </div>
  )
}

const BUTTON = {
  primary: 'bg-plate text-on-plate hover:bg-plate-dark',
  quiet: 'bg-plate-soft text-ink hover:brightness-110',
  danger: 'bg-transparent text-down border border-line hover:border-down',
  ink: 'bg-solid text-on-solid hover:opacity-90',
}

export function Button({ variant = 'primary', size = 'md', className = '', type = 'button', ...rest }) {
  const sizing = size === 'sm' ? 'h-9 px-3 text-sm rounded-[10px]' : size === 'lg' ? 'h-[50px] px-5 text-[17px] rounded-[14px]' : 'h-10 px-4 text-[15px] rounded-xl'
  return (
    <button
      type={type}
      className={`inline-flex shrink-0 items-center justify-center gap-2 press font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${sizing} ${BUTTON[variant]} ${className}`}
      {...rest}
    />
  )
}

export function Field({ label, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-sm font-medium text-mute">{label}</span>
      {children}
    </label>
  )
}

export const inputClass =
  'h-11 w-full rounded-[10px] border border-line bg-field px-3 text-ink placeholder:text-hint focus:border-plate focus:outline-none focus:ring-2 focus:ring-plate/25'

export function Input(props) {
  return <input {...props} className={`${inputClass} ${props.className || ''}`} />
}

/** Takes <option> children like a select, but opens our own sheet instead of the phone's list. */
export function Select({ title, value, onChange, children, className = '', bare = false }) {
  const [open, setOpen] = useState(false)
  const options = Children.toArray(children).map((o) => ({ value: o.props.value, label: o.props.children }))
  const current = options.find((o) => String(o.value) === String(value ?? ''))
  return (
    <>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(true)}
        className={`press inline-flex items-center justify-between gap-2 text-left ${bare ? '' : inputClass} ${className}`}>
        <span className="sr-only">{title}: </span>
        <span className="min-w-0 truncate">{current?.label}</span>
        <svg viewBox="0 0 12 12" className="h-3 w-3 shrink-0 text-mute" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 4.250 6 8l4-3.750" /></svg>
      </button>
      {open && <PickSheet title={title} options={options} value={value} onClose={() => setOpen(false)} onPick={(v) => onChange({ target: { value: v } })} />}
    </>
  )
}

/** A date as a button that opens our calendar. Shows Today, Yesterday or the date. */
export function DateInput({ title, value, max, onChange, className = '' }) {
  const [open, setOpen] = useState(false)
  const label = value === today() ? 'Today' : value === addDays(today(), -1) ? 'Yesterday' : value.slice(0, 4) === today().slice(0, 4) ? shortDate(value) : `${dayMonth(value)} ${value.slice(0, 4)}`
  return (
    <>
      <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}
        className={`press inline-flex items-center justify-between gap-2.5 text-left whitespace-nowrap ${inputClass} ${className}`}>
        <span className="sr-only">{title}: </span>
        <span className="num">{label}</span>
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0 text-mute" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 6.500h14a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7.500a1 1 0 0 1 1-1ZM4 11h16M8.500 4v4M15.500 4v4" /></svg>
      </button>
      {open && <DateSheet title={title} value={value} max={max} onPick={onChange} onClose={() => setOpen(false)} />}
    </>
  )
}

/** "+2.5%", in words where the number against last time would argue with the colour. */
function pctText(direction, pct) {
  if (pct == null) return ''
  if (direction === 'UP' && pct <= 0) return 'New best'
  if (direction === 'DOWN' && pct >= 0) return 'Still down'
  const size = Math.abs(pct).toLocaleString('en-US', { maximumFractionDigits: 1 })
  return size === '0' ? 'Same' : `${pct > 0 ? '+' : '−'}${size}%`
}

/** Change since last time: a glowing blade when it means something (see Blade), plain text on a normal day. */
export function Delta({ direction, pct, size = 'md', text = pctText(direction, pct) }) {
  if (direction === 'SAME') return text ? <span className={`num shrink-0 font-semibold text-mute ${size === 'lg' ? 'text-lg' : 'text-[15px]'}`}>{text}</span> : null
  if (!['UP', 'DOWN', 'HOLD'].includes(direction)) {
    return <span className="inline-flex h-6 shrink-0 items-center rounded-full px-2 text-xs font-semibold whitespace-nowrap text-mute ring-1 ring-line">First log</span>
  }
  return <Blade direction={direction} text={text} size={size} />
}

const STROKE = { UP: 'var(--color-up)', DOWN: 'var(--color-down)', HOLD: 'var(--color-same)', SAME: 'var(--color-mute)', NEW: 'var(--color-mute)' }

export function Spark({ values, direction = 'NEW', width = 72, height = 26 }) {
  if (!values || values.length < 2) return <span style={{ width, height }} className="inline-block" />
  const min = Math.min(...values)
  const range = Math.max(...values) - min || 1
  const step = (width - 4) / (values.length - 1)
  const points = values.map((v, i) => [2 + i * step, height - 3 - ((v - min) / range) * (height - 6)])
  const [lastX, lastY] = points.at(-1)
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="shrink-0">
      <polyline points={points.map((p) => p.join(',')).join(' ')} fill="none" stroke={STROKE[direction]}
        strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lastX} cy={lastY} r="2.5" fill={STROKE[direction]} />
    </svg>
  )
}

export function Notice({ tone = 'info', children }) {
  const tones = { info: 'bg-plate-soft text-accent', error: 'bg-down-soft text-down', ok: 'bg-up-soft text-up', warn: 'bg-same-soft text-same' }
  return <p role={tone === 'error' ? 'alert' : undefined} className={`rounded-md px-3 py-2 text-sm font-medium ${tones[tone]}`}>{children}</p>
}

export function Loading({ label = 'Loading' }) {
  return <p className="px-4 py-6 text-sm text-mute" aria-live="polite">{label}…</p>
}

export function Empty({ title, children, action }) {
  return (
    <div className="px-4 py-8 text-center">
      <p className="text-lg font-semibold">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-sm text-sm text-mute">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

/** Loading / error / data switch for a TanStack query. */
export function Async({ query, children, empty }) {
  if (query.isPending) return <Loading />
  if (query.isError) {
    return (
      <div className="p-4">
        <Notice tone="error">{query.error.message}</Notice>
        <Button variant="quiet" size="sm" className="mt-3" onClick={() => query.refetch()}>Try again</Button>
      </div>
    )
  }
  if (empty && (query.data == null || (Array.isArray(query.data) && query.data.length === 0))) return empty
  return children(query.data)
}

export function Segmented({ value, onChange, options, label }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex max-w-full gap-1 overflow-x-auto rounded-md border border-line bg-panel p-1">
      {options.map((option) => (
        <button
          key={option.value}
          role="tab"
          type="button"
          aria-selected={value === option.value}
          onClick={() => onChange(option.value)}
          className={`press h-8 shrink-0 rounded px-3 text-sm font-semibold ${value === option.value ? 'bg-solid text-on-solid' : 'text-mute hover:text-ink'}`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

/** Bottom sheet on phones, centred dialog on larger screens. */
export function Sheet({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !springSheetOpen() && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="sheet-backdrop fixed inset-0 z-50 flex items-end justify-center bg-backdrop sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title}
        className="sheet-panel flex max-h-[88dvh] w-full flex-col rounded-t-xl bg-panel pb-[env(safe-area-inset-bottom)] sm:max-w-lg sm:rounded-xl sm:pb-0">
        <span className="mx-auto mt-2 h-1 w-10 rounded-full bg-mute/40 sm:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="text-xl font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="press grid h-10 w-10 place-items-center rounded-md text-mute hover:text-ink">
            <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  )
}

const ICONS = {
  up: 'M12 19V5m-6 6 6-6 6 6',
  down: 'M12 5v14m-6-6 6 6 6-6',
  chevron: 'm6 9 6 6 6-6',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7',
}

/** One stroke family for every small icon in the app. */
export function Icon({ name, className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.25"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  )
}

/** Big page title that rises into place. Pass `key` changes to replay it. */
export function PageTitle({ children, className = '' }) {
  return (
    <h1 className={`title-in text-[34px] leading-[1.1] md:text-5xl ${className}`}>{children}</h1>
  )
}

/** A small badge for personal records, stamped in on first render. */
export function PrBadge({ stamp = false }) {
  return (
    <span className={`ml-2 inline-block rounded bg-plate px-1.5 py-0.5 align-middle text-[11px] font-bold text-on-plate ${stamp ? 'stamp' : ''}`}>PR</span>
  )
}

/** Counts up from zero once, on first mount. */
export function CountUp({ value, digits = 1, duration = 900 }) {
  // Counts from whatever is on screen to each new value, so data arriving late still shows.
  const [shown, setShown] = useState(0)
  const from = useRef(0)
  useEffect(() => {
    if (!Number.isFinite(value)) return undefined
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { from.current = value; setShown(value); return undefined }
    let frame
    const start = performance.now(), begin = from.current
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration)
      const v = begin + (value - begin) * (1 - Math.pow(1 - t, 3))
      from.current = v
      setShown(v)
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, duration])
  return num(Number.isFinite(value) ? shown : value, digits)
}
