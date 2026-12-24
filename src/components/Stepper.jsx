import { useState } from 'react'
import { Icon } from './ui'

/**
 * A number with minus and plus on its sides, also typed. value: the text to show. onType(text) while typing,
 * onStep(1 | -1) on a tap. While you type, the box keeps your text; leave it empty and it shows value again.
 * steps={false} hides the buttons, for a box that has nothing to count from yet.
 */
export default function Stepper({ id, label, value, placeholder, onType, onStep, steps = true, whole = false, width, tall = false, className = '' }) {
  const [typing, setTyping] = useState(null)
  // A box that was empty when you tapped it stays plain until you leave it, so nothing moves under your thumb.
  const [plain, setPlain] = useState(false)
  const counting = steps && !plain
  const side = `press grid min-w-0 flex-1 place-items-center self-stretch text-mute ${counting ? '' : 'hidden'}`
  const step = (by) => { setTyping(null); onStep(by) }
  return (
    <span className={`flex min-w-0 items-center overflow-hidden rounded-xl border bg-chalk ${tall ? 'h-14' : 'h-12'} ${className || 'border-mute'}`}>
      <button type="button" aria-label={`${label}, less`} onClick={() => step(-1)} className={side}><Icon name="minus" className="h-[18px] w-[18px]" /></button>
      <input id={id} type="text" inputMode={whole ? 'numeric' : 'decimal'} autoComplete="off" aria-label={label} placeholder={placeholder} value={typing ?? value}
        onFocus={(e) => { const el = e.target; setTyping(value); setPlain(!steps); requestAnimationFrame(() => el.select()) }}
        onBlur={() => { setTyping(null); setPlain(false) }}
        onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur() }}
        onChange={(e) => {
          const text = whole ? e.target.value.replace(/\D/g, '') : e.target.value.replace(',', '.').replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1')
          setTyping(text); onType(text)
        }}
        className={`num h-full min-w-0 bg-transparent p-0 text-center font-bold text-ink outline-none placeholder:font-semibold placeholder:text-mute ${tall ? 'text-[22px]' : 'text-[17px]'}`}
        style={counting ? { flex: 'none', width } : { flex: '1 1 0' }} />
      <button type="button" aria-label={`${label}, more`} onClick={() => step(1)} className={side}><Icon name="plus" className="h-[18px] w-[18px]" /></button>
    </span>
  )
}
