import { useLayoutEffect, useRef } from 'react'
import SpringSheet from './SpringSheet'
import { ROWS, ROW_INSIDE } from './rows'

/** One choice from a list, in our own bottom sheet. options: [{ value, label }]. A tap picks and closes. */
export default function PickSheet({ title, options, value, onPick, onClose }) {
  const list = useRef(null)
  // Long lists open at the current choice.
  useLayoutEffect(() => {
    const row = list.current?.querySelector('[aria-selected="true"]')
    if (row) list.current.scrollTop = row.offsetTop - list.current.clientHeight / 2 + row.offsetHeight / 2
  }, [])
  return (
    <SpringSheet open onClose={onClose} label={title}>
      {(close) => (
        <>
          <h2 className="text-center text-lg font-semibold">{title}</h2>
          <div ref={list} role="listbox" aria-label={title} className={`relative mt-3 max-h-[60dvh] touch-pan-y overflow-y-auto overscroll-contain rounded-[14px] ${ROWS}`}>
            {options.map((o) => {
              const on = String(o.value) === String(value ?? '')
              return (
                <button key={o.value} type="button" role="option" aria-selected={on} onClick={() => { if (!on) onPick(o.value); close() }}
                  className={`flex min-h-13 w-full items-center justify-between gap-3 px-4 py-2 text-left text-[17px] font-medium transition-colors active:bg-field ${ROW_INSIDE}`}>
                  <span className="num min-w-0">{o.label}</span>
                  {on && (
                    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500" /></svg>
                  )}
                </button>
              )
            })}
          </div>
        </>
      )}
    </SpringSheet>
  )
}
