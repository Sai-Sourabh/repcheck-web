import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { DEMO, api } from '../api'
import { GENDERS, useSaveGender } from '../lib/figure'
import SpringSheet from './SpringSheet'
import { Notice } from './ui'

/** Asks accounts made before sign-up had a gender field, once per app start, never in the middle of a workout. */
export default function GenderPrompt() {
  const [later, setLater] = useState(false)
  const { pathname } = useLocation()
  const me = useQuery({ queryKey: ['me'], queryFn: api.me, enabled: !DEMO })
  const save = useSaveGender()
  // null means never asked; undefined means the server doesn't know the field yet.
  if (DEMO || later || me.data?.gender !== null || pathname === '/log') return null
  return (
    <SpringSheet open onClose={() => setLater(true)} label="Your gender">
      <h2 className="text-center text-xl font-bold">Your gender?</h2>
      <p className="mt-1 text-center text-sm text-mute">Sets the body figure on Progress.</p>
      <div className="mt-5 grid gap-2">
        {GENDERS.map(([id, label]) => (
          <button key={id} type="button" disabled={save.isPending} onClick={() => save.mutate(id)}
            className={`press h-13 rounded-2xl bg-chalk text-[17px] font-semibold ring-1 ring-line disabled:opacity-60 ${save.isPending && save.variables === id ? 'ring-2 ring-ink' : ''}`}>{label}</button>
        ))}
      </div>
      {save.isError && <div className="mt-3"><Notice tone="error">Couldn't save. Try again.</Notice></div>}
      <button type="button" onClick={() => setLater(true)} className="press mx-auto mt-3 block h-11 px-6 text-sm font-semibold text-mute">Not now</button>
    </SpringSheet>
  )
}
