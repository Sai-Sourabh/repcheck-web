import { NavLink } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { DEMO } from '../api'
import { resetDemo } from '../api/demo'
import { useDraft } from '../store'
import ModeToggle from './ThemePicker'
import { FlagHost } from './Flag'
import { useHealthAutoSync } from '../native/health'

const icon = (d) => (
  <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)

const NAV = [
  { to: '/', label: 'Today', icon: icon('M4 19V9m5 10V5m5 14v-7m5 7V8') },
  { to: '/log', label: 'Log', icon: icon('M2 12h2m16 0h2M6 7v10M18 7v10M6 12h12M9 9v6m6-6v6') },
  { to: '/history', label: 'History', icon: icon('M5 6h14M5 12h14M5 18h9') },
  { to: '/progress', label: 'Progress', icon: icon('M4 17l5-6 4 3 7-9M15 5h5v5') },
  { to: '/plans', label: 'Plans', icon: icon('M7 4h10a1 1 0 011 1v15H6V5a1 1 0 011-1zm2 5h6m-6 4h6m-6 4h3') },
  { to: '/activity', label: 'Activity', icon: icon('M4 13h3l2-6 4 11 2-5h5') },
]

export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill="var(--color-plate)" />
        <path d="M8 20l6-8 4 5 6-8" fill="none" stroke="var(--color-on-plate)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="text-xl font-bold tracking-tight">RepCheck</span>
    </span>
  )
}

export default function Layout({ children }) {
  const queryClient = useQueryClient()
  const draftActive = useDraft((s) => s.active)
  useHealthAutoSync()

  const reset = () => {
    if (!window.confirm('Reset the demo? This restores the sample data and removes anything you logged here.')) return
    resetDemo()
    useDraft.getState().discard()
    queryClient.invalidateQueries()
  }

  return (
    <div id="page-root" className="min-h-dvh bg-chalk">
      {DEMO && (
        <div className="flex items-center justify-between gap-3 bg-panel px-4 pt-[calc(env(safe-area-inset-top)+8px)] pb-2 text-sm text-mute">
          <span>Demo data, saved in this browser only.</span>
          <button type="button" onClick={reset} className="shrink-0 font-semibold text-ink underline underline-offset-2">Reset demo</button>
        </div>
      )}

      <header className={`mx-auto flex w-full max-w-5xl items-center justify-between px-4 ${DEMO ? 'pt-4' : 'pt-[calc(env(safe-area-inset-top)+16px)]'} md:px-8 md:pt-[calc(env(safe-area-inset-top)+24px)]`}>
        <Logo />
        <ModeToggle />
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 pt-4 pb-32 md:px-8 md:pt-6">{children}</main>

      <FlagHost />

      {/* Frosted tab bar floating above the content, on every screen size. */}
      <nav aria-label="Main"
        className="material fixed bottom-[max(12px,env(safe-area-inset-bottom))] left-1/2 z-40 flex -translate-x-1/2 gap-0.5 rounded-[26px] p-1.5 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.45)] ring-1 ring-line">
        {NAV.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.to === '/'}
            className={({ isActive }) => `press relative flex h-[52px] w-[58px] flex-col items-center justify-center gap-0.5 rounded-[20px] text-[11px] font-semibold sm:w-[72px] ${isActive ? 'bg-rail-active text-ink' : 'text-mute hover:text-ink'}`}>
            {item.icon}
            {item.label}
            {item.to === '/log' && draftActive && <span className="absolute top-1.5 right-3 h-2 w-2 rounded-full bg-up" aria-label="Workout in progress" />}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
