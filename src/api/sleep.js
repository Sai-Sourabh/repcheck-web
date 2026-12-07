// Sleep score, the same rules as the backend's SleepScorer (keep the two in step):
// 60 for length (full at 7-9 h asleep), 15 for time asleep out of time in bed (full from 90%),
// 25 for the deep + REM share (full from 40%, a neutral 15 without stages).
export const GOOD = 85
export const OKAY = 70

export function sleepScore(asleepMinutes, awakeMinutes, deepPlusRem) {
  const hours = asleepMinutes / 60
  const length = hours < 7 ? Math.max(0, (60 * (hours - 4.5)) / 2.5) : hours <= 9 ? 60 : Math.max(40, 60 - (hours - 9) * 10)
  const clamp = (v) => Math.max(0, Math.min(1, v))
  const efficiency = asleepMinutes / Math.max(1, asleepMinutes + awakeMinutes)
  const settled = clamp((efficiency - 0.75) / 0.15) * 15
  const depth = deepPlusRem == null ? 15 : clamp(deepPlusRem / (asleepMinutes * 0.4)) * 25
  return Math.round(Math.max(0, Math.min(100, length + settled + depth)))
}

export const sleepBand = (score) => (score >= GOOD ? 'GOOD' : score >= OKAY ? 'OKAY' : 'BAD')

export const BAND = {
  GOOD: { label: 'Good', color: 'var(--color-up)', text: 'text-up' },
  OKAY: { label: 'Okay', color: 'var(--color-same)', text: 'text-same' },
  BAD: { label: 'Bad', color: 'var(--color-down)', text: 'text-down' },
}

/** 452 -> "7h 32m" */
export const hoursMinutes = (minutes) => `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`
