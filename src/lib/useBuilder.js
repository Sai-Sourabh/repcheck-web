import { useQuery } from '@tanstack/react-query'
import { DEMO, api } from '../api'
import { builderChoice, builderOn } from '../api/buildDay'
import { usePrefs } from '../store'

/**
 * Whether Build a workout shows, and the Settings switch for it. Stays hidden until the plans have loaded.
 * The demo comes with a plan, but visitors should still find it there, so it starts on.
 */
export function useBuilder() {
  const choice = usePrefs((s) => s.builder)
  const setBuilder = usePrefs((s) => s.setBuilder)
  const plans = useQuery({ queryKey: ['templates'], queryFn: api.listTemplates })
  if (DEMO) return { hasPlan: true, on: choice ?? true, set: (on) => setBuilder(on ? null : false) }
  return {
    hasPlan: !!plans.data?.length,
    on: choice != null || !!plans.data ? builderOn(choice, plans.data) : false,
    set: (on) => setBuilder(builderChoice(on, plans.data)),
  }
}
