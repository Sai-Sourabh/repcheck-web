import SpringSheet from './SpringSheet'
import { Icon } from './ui'

/** The grips as a plain list. One tap picks and closes. */
export default function GripSheet({ setNumber, grips, value, onPick, onClose }) {
  return (
    <SpringSheet open onClose={onClose} label={`Set ${setNumber} grip`}>
      <h2 className="text-center text-lg font-semibold">Set {setNumber} grip</h2>
      <ul className="mt-3 overflow-hidden rounded-2xl bg-chalk">
        {grips.map(([id, name]) => (
          <li key={id} className="border-b border-line last:border-0">
            <button type="button" aria-pressed={value === id} onClick={() => { onPick(id); onClose() }}
              className="press flex h-13 w-full items-center justify-between px-4 text-left text-[17px] font-medium">
              {name}{value === id && <Icon name="check" />}
            </button>
          </li>
        ))}
      </ul>
    </SpringSheet>
  )
}
