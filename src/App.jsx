import { Suspense, useEffect } from 'react'
import { lazyPage } from './lib/lazyPage'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { DEMO, api, demoAsked } from './api'
import { useAuth } from './store'
import Layout from './components/Layout'
import ConfirmHost from './components/Confirm'
import ConfirmEmailPrompt from './components/ConfirmEmailPrompt'
import GenderPrompt from './components/GenderPrompt'
import ErrorBoundary from './components/ErrorBoundary'
import { useApplyTheme } from './components/ThemePicker'
import Auth from './pages/Auth'
import Today from './pages/Today'
import LogWorkout from './pages/LogWorkout'
import Plans from './pages/Plans'
import { Loading } from './components/ui'

// Chart-heavy pages load on demand to keep the first paint light.
const Progress = lazyPage(() => import('./pages/Progress'))
const Lift = lazyPage(() => import('./pages/Lift'))
const Activity = lazyPage(() => import('./pages/Activity'))
const Admin = lazyPage(() => import('./pages/Admin'))
const BuildWorkout = lazyPage(() => import('./pages/BuildWorkout'))
const Settings = lazyPage(() => import('./pages/Settings'))
const Watch = lazyPage(() => import('./pages/Settings').then((m) => ({ default: m.Watch })))

// A crash in one page shows its error there; moving to another page clears it.
function Safe({ children }) {
  const { pathname } = useLocation()
  return <ErrorBoundary key={pathname}>{children}</ErrorBoundary>
}

export default function App() {
  const token = useAuth((s) => s.token)
  const setUser = useAuth((s) => s.setUser)
  // A shared /?demo link always opens the login page, even for someone logged in.
  const signedIn = DEMO || (!!token && !demoAsked())
  useApplyTheme()

  // Keeps the stored profile fresh (and loads the demo profile).
  const me = useQuery({ queryKey: ['me'], queryFn: api.me, enabled: signedIn })
  useEffect(() => {
    if (me.data) setUser(me.data)
  }, [me.data, setUser])

  const { pathname } = useLocation()
  if (pathname === '/admin') return <Suspense fallback={<Loading />}><Admin /></Suspense>

  if (!signedIn) {
    return (
      <Routes>
        <Route path="*" element={<Auth />} />
      </Routes>
    )
  }
  // Their own full screens: no tab bar.
  if (pathname === '/build') return <Safe><Suspense fallback={<Loading />}><BuildWorkout /></Suspense></Safe>
  if (pathname === '/settings') return <Safe><Suspense fallback={<Loading />}><Settings /></Suspense></Safe>
  if (pathname === '/settings/watch') return <Safe><Suspense fallback={<Loading />}><Watch /></Suspense></Safe>
  return (
    <Layout>
      <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/" element={<Safe><Today /></Safe>} />
        <Route path="/log" element={<Safe><LogWorkout /></Safe>} />
        <Route path="/history" element={<Navigate to="/progress?tab=history" replace />} />
        <Route path="/progress" element={<Safe><Progress /></Safe>} />
        <Route path="/progress/lift/:id" element={<Safe><Lift /></Safe>} />
        <Route path="/plans" element={<Safe><Plans /></Safe>} />
        <Route path="/activity" element={<Safe><Activity /></Safe>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
      <GenderPrompt />
      <ConfirmEmailPrompt />
      <ConfirmHost />
    </Layout>
  )
}
