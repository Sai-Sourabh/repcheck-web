import { useAppUpdate } from '../native/appUpdate'

/** Android app only: a newer APK is out. One tap downloads it; Android asks to confirm the install. */
export default function UpdateBanner() {
  const { build, install, dismiss } = useAppUpdate()
  if (!build) return null
  return (
    <div role="status" className="mb-4 flex items-center gap-3 rounded-2xl bg-panel p-3 ring-1 ring-line">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Update available</p>
        <p className="text-sm text-mute">A new version of the app is ready. It installs over this one.</p>
      </div>
      <button type="button" onClick={install} className="press h-10 shrink-0 rounded-xl bg-ink px-4 text-sm font-semibold text-chalk">Update</button>
      <button type="button" aria-label="Not now" onClick={() => dismiss(build)} className="press flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-mute">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
  )
}
