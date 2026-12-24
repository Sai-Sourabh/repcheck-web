import { BIG_THREE, pickLift } from '../api/trend'
import { usePrefs } from '../store'
import SpringSheet from './SpringSheet'
import { Button, Select } from './ui'

/** Picks the three lifts for Today, from the ones that have been logged. */
export default function BigThreeEditor({ lifts, onClose }) {
  const { bigThree, setBigThree } = usePrefs()
  const sorted = [...lifts].sort((a, b) => a.exerciseName.localeCompare(b.exerciseName))
  return (
    <SpringSheet open onClose={onClose} label="Your big three">
      <p className="text-xl font-bold">Your big three</p>
      <p className="mt-1 text-sm text-mute">Pick the three lifts you want on Today. Any lift you have logged works.</p>
      <div className="mt-4 grid gap-4">
        {BIG_THREE.map((group, i) => (
          <label key={group.key} className="grid gap-1.5">
            <span className="text-sm font-semibold text-mute">Lift {i + 1}</span>
            <Select title={group.title} value={bigThree?.[group.key] || ''} onChange={(e) => setBigThree(group.key, e.target.value)}>
              <option value="">{group.title} ({pickLift(lifts, group) ? 'default' : 'not logged yet'})</option>
              {sorted.map((l) => <option key={l.exerciseId} value={l.exerciseId}>{l.exerciseName}</option>)}
            </Select>
          </label>
        ))}
      </div>
      <Button size="lg" className="mt-5 w-full" onClick={onClose}>Done</Button>
    </SpringSheet>
  )
}
