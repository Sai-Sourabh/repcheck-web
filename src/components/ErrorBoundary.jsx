import { Component } from 'react'
import { isStaleChunk } from '../lib/lazyPage'

/**
 * Catches a crash in one page so the rest of the app (and the tab bar) keeps working,
 * and shows the actual error so it can be reported.
 */
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('Page crashed', error, info?.componentStack)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    if (isStaleChunk(error)) {
      return (
        <div className="rounded-[22px] bg-panel p-5" role="alert">
          <p className="text-xl font-bold">A new version is ready</p>
          <p className="mt-2 text-mute">RepCheck was updated while it was open. Reload to get the latest.</p>
          <button type="button" onClick={() => location.reload()} className="press mt-4 h-10 rounded-xl bg-solid px-4 font-semibold text-on-solid">Reload</button>
        </div>
      )
    }
    const clearAndReload = () => {
      try { localStorage.removeItem('repcheck-cache') } catch { /* private mode */ }
      location.reload()
    }
    return (
      <div className="rounded-[22px] bg-panel p-5" role="alert">
        <p className="text-xl font-bold">This page hit a problem</p>
        <p className="mt-2 text-mute">The rest of the app still works. If this keeps happening, send a screenshot of this message.</p>
        <pre className="mt-3 overflow-x-auto rounded-xl bg-chalk p-3 text-xs whitespace-pre-wrap text-down">{String(error?.message || error)}</pre>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => this.setState({ error: null })} className="press h-10 rounded-xl bg-solid px-4 font-semibold text-on-solid">Try again</button>
          <button type="button" onClick={clearAndReload} className="press h-10 rounded-xl bg-plate-soft px-4 font-semibold">Clear saved data and reload</button>
        </div>
      </div>
    )
  }
}
