const words = (text) => text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)

/** Every word typed is in the name, in any order: "weighted dips" finds Weighted Chest Dip, "bw" is bodyweight. */
export function searchName(exercise, typed) {
  const name = [...words(exercise.name), ...(exercise.equipment === 'BODYWEIGHT' ? ['bodyweight', 'bw'] : [])]
  const whole = name.join(' ')
  return words(typed).every((word) => whole.includes(word) || name.includes(word.replace(/s$/, '')))
}
