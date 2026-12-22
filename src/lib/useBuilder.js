import { useQuery } from '@tanstack/react-query'
import { api } from '../api'
import { builderChoice, builderOn } from '../api/buildDay'
import { usePrefs } from '../store'

/** Whether Build a workout shows, and the Settings switch for it. Stays hidden until the plans have loaded. */
export function useBuilder() {
  const choice = usePrefs((s) => s.builder)
  const setBuilder = usePrefs((s) => s.setBuilder)
  const plans = useQuery({ queryKey: ['templates'], queryFn: api.listTemplates })
  return {
    hasPlan: !!plans.data?.length,
    on: choice != null || !!plans.data ? builderOn(choice, plans.data) : false,
    set: (on) => setBuilder(builderChoice(on, plans.data)),
  }
}
