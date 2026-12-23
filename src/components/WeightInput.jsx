import { useState } from 'react'
import { useUnit } from '../store'
import { fromKg, toKg } from '../units'
import { Input } from './ui'

const text = (kg) => (kg === '' || kg == null ? '' : String(fromKg(kg)))

/**
 * A weight box in the lifter's unit. value and onChange are in kg ('' when empty), and the box keeps what was
 * typed, so "137.5" never turns into "137.4" while you are still in it.
 */
export default function WeightInput({ value, onChange, placeholder, ...rest }) {
  const unit = useUnit()
  const [typed, setTyped] = useState(null)
  const mine = typed && typed.unit === unit && typed.kg === value
  return (
    <Input type="number" inputMode="decimal" min="0" step="0.5" {...rest} value={mine ? typed.shown : text(value)}
      placeholder={Number(placeholder) > 0 ? text(placeholder) : placeholder}
      onChange={(e) => {
        const shown = e.target.value, kg = shown === '' ? '' : unit === 'kg' ? shown : String(toKg(shown))
        setTyped({ shown, kg, unit })
        onChange(kg)
      }} />
  )
}
