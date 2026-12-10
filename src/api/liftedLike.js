// Turns a session's volume into something you can picture: "≈ 1.3 elephants". Short enough for a small tile.
const THINGS = [
  [12000, 'bus', 'buses'],
  [6000, 'elephant', 'elephants'],
  [1500, 'car', 'cars'],
  [300, 'piano', 'pianos'],
  [100, 'fridge', 'fridges'],
]

export function liftedLike(kg) {
  if (!(kg > 0)) return null
  const [weight, one, many] = THINGS.find(([w]) => kg >= w) || THINGS.at(-1)
  const n = Math.round((kg / weight) * 10) / 10
  const shown = n % 1 === 0 ? n.toFixed(0) : n.toFixed(1)
  return `≈ ${shown} ${n === 1 || n < 1 ? one : many}`
}
