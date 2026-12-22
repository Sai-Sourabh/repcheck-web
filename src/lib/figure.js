import { api } from '../api'
import { useAuth, usePrefs } from '../store'
import { useMutation, useQueryClient } from '@tanstack/react-query'

export const GENDERS = [['MALE', 'Male'], ['FEMALE', 'Female'], ['NON_BINARY', 'Non-binary']]

/** Which body figure to show: the one picked in Settings, else by gender. Non-binary and unknown use the male one. */
export const figureFor = (gender, choice) => choice || (gender === 'FEMALE' ? 'female' : 'male')

export function useFigure() {
  const gender = useAuth((s) => s.user?.gender)
  const choice = usePrefs((s) => s.figureChoice)
  return figureFor(gender, choice)
}

/** Saves the gender on the account; the figure then follows it. */
export function useSaveGender(onSaved) {
  const setUser = useAuth((s) => s.setUser)
  const setFigure = usePrefs((s) => s.setFigure)
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (gender) => api.updateProfile({ gender }),
    onSuccess: (user) => {
      setUser(user)
      queryClient.setQueryData(['me'], user)
      setFigure(null)
      onSaved?.()
    },
  })
}
