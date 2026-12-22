import { create } from 'zustand'
import SpringSheet from './SpringSheet'
import { Button } from './ui'

const useAsk = create(() => ({ question: null }))

/** Asks before something that can't be undone: if (await ask({ title, message, action })) ... */
export const ask = (question) => new Promise((resolve) => useAsk.setState({ question: { ...question, resolve } }))

/** Mounted once, at the root of the app. */
export default function ConfirmHost() {
  const question = useAsk((s) => s.question)
  if (!question) return null
  const { title, message, action, cancel = 'Cancel', resolve } = question
  // Closing any other way (Cancel, drag, tap outside) counts as no.
  const done = () => { resolve(false); useAsk.setState((s) => (s.question === question ? { question: null } : s)) }
  return (
    <SpringSheet open onClose={done} label={title}>
      {(close) => (
        <div className="text-center">
          <h2 className="text-xl font-bold text-balance">{title}</h2>
          {message && <p className="mt-1.5 text-mute text-balance">{message}</p>}
          <div className="mt-5 grid gap-2">
            <Button size="lg" variant="quiet" className="w-full !text-down" onClick={() => { resolve(true); close() }}>{action}</Button>
            <Button size="lg" variant="quiet" className="w-full" autoFocus onClick={close}>{cancel}</Button>
          </div>
        </div>
      )}
    </SpringSheet>
  )
}
