// Speed test of the live server, run from the admin page: this browser acts as several people at once.
// It only reads, with the account signed in here, so nothing is saved or changed.
import { today } from '../api/math'

export const PEOPLE = [1, 10, 20, 30]
const GIVE_UP_MS = 30_000
const TAPS = 5
/** Once this many requests fail, or opening takes this long, more people would only hurt whoever is using the app. */
const TOO_MANY_FAILED = 0.2
const TOO_SLOW_MS = 25_000

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** What the app asks for when someone opens Today: one request (see http.js). */
export const openPaths = () => ['/api/home?parts=me,templates,recent,lifts,streaks,heatmap,sync,exercises']
/** What it asks for as they move around. */
export const tapPaths = (exerciseId) => ['/api/analytics/lifts', `/api/analytics/volume?date=${today()}`, '/api/analytics/balance', '/api/workouts?page=0&size=15',
  ...(exerciseId ? [`/api/analytics/exercises/${exerciseId}/history`, `/api/workouts/previous?exerciseIds=${exerciseId}`] : [])]

/** The value under which this share of the times falls. */
export function percentile(times, share) {
  if (!times.length) return null
  const sorted = [...times].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.ceil(share * sorted.length) - 1)]
}

export const seconds = (ms) => (ms == null ? '–' : ms < 950 ? `${Math.round(ms / 10) * 10} ms` : `${(ms / 1000).toFixed(1)} s`)
/** What a person makes of it: under 2 s to open feels quick, over 5 s feels stuck. */
export const feel = (row) => (row.failed > 0 || row.open == null || row.open > 5000 ? 'slow' : row.open > 2000 ? 'ok' : 'quick')

/** How hard the server worked between two looks at it, as a share of what it may use. null when the host doesn't say. */
export function busy(before, after) {
  const passed = after && before ? after.atMs - before.atMs : 0
  if (passed <= 0) return null
  const cores = (after.cpuMs - before.cpuMs) / passed
  return { cores, share: after.cpuLimit ? cores / after.cpuLimit : null, heldBack: after.throttledMs == null ? null : Math.min(1, (after.throttledMs - before.throttledMs) / passed), databaseMs: after.databaseMs }
}
const pct = (v) => `${Math.round(v * 100)}%`
export const busyText = (b) => (!b ? '' : [b.share == null ? `server used ${pct(b.cores)} of a core` : `server at ${pct(b.share)} of its CPU`, b.heldBack == null ? '' : `held back ${pct(b.heldBack)} of the time`, `database ${seconds(b.databaseMs)} away`].filter(Boolean).join(', '))

export function asText({ wakeMs, rows, stopped }) {
  const line = (r) => `${r.people} ${r.people === 1 ? 'person' : 'people'}: Today opens in ${seconds(r.open)} (slowest ${seconds(r.openMax)}), a tap takes ${seconds(r.tap)} (slowest 5% over ${seconds(r.tapSlow)}), ${r.failed} of ${r.requests} failed${r.busy ? `; while opening, ${busyText(r.busy)}` : ''}`
  return [`RepCheck speed test, ${new Date().toLocaleString('en-GB')}`, `Server answered in ${seconds(wakeMs)}`, ...rows.map(line), ...(stopped ? ['Stopped early: the server was struggling.'] : [])].join('\n')
}

/** base: server address. token: of the signed-in account. onStep: text while it runs. load: asks the server how hard it is
 *  working. pause: ms between steps, shorter in tests. */
export async function runSpeedTest({ base, token, load = async () => null, onStep = () => {}, onRow = () => {}, people = PEOPLE, pause = 3000 }) {
  const read = async (path) => {
    const from = performance.now()
    try {
      // no-store: the browser would otherwise line up equal requests and answer them one by one.
      const response = await fetch(base + path, { cache: 'no-store', headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(GIVE_UP_MS) })
      const body = await response.json()
      return { ok: response.ok, status: response.status, ms: performance.now() - from, body }
    } catch {
      return { ok: false, status: 0, ms: performance.now() - from }
    }
  }

  onStep('Waking the server')
  const from = performance.now()
  let up = await read('/api/health')
  while (!up.ok && performance.now() - from < 120_000) { await wait(pause); up = await read('/api/health') }
  if (!up.ok) throw new Error('The server did not answer. Try again in a minute.')
  const wakeMs = performance.now() - from

  // One visit that doesn't count: it sets up the connection, and finds a lift to open later.
  const first = await Promise.all(openPaths().map(read))
  if (first.some((r) => r.status === 401)) throw new Error('Sign in to RepCheck in this browser first, then come back here.')
  const exerciseId = first[0].body?.lifts?.[0]?.exerciseId
  await Promise.all(tapPaths(exerciseId).map(read))

  const rows = []
  let stopped = false
  for (const n of people) {
    const name = n === 1 ? '1 person' : `${n} people`
    await wait(pause)
    onStep(`${name} opening the app at the same moment`)
    const before = await load().catch(() => null)
    const opens = await Promise.all(Array.from({ length: n }, async () => {
      const start = performance.now(), all = await Promise.all(openPaths().map(read))
      return { ms: performance.now() - start, all }
    }))
    const worked = busy(before, await load().catch(() => null))
    await wait(pause)
    onStep(`${name} tapping around`)
    const paths = tapPaths(exerciseId)
    const taps = (await Promise.all(Array.from({ length: n }, async (_, who) => {
      const mine = []
      for (let i = 0; i < TAPS; i++) {
        await wait(pause * (0.5 + Math.random())) // people don't tap in step
        mine.push(await read(paths[(who + i) % paths.length]))
      }
      return mine
    }))).flat()

    const every = [...opens.flatMap((o) => o.all), ...taps], failed = every.filter((r) => !r.ok).length
    const whole = opens.filter((o) => o.all.every((r) => r.ok)).map((o) => o.ms), good = taps.filter((r) => r.ok).map((r) => r.ms)
    const row = { people: n, open: percentile(whole, 0.5), openMax: percentile(whole, 1), tap: percentile(good, 0.5), tapSlow: percentile(good, 0.95), failed, requests: every.length, busy: worked }
    rows.push(row); onRow(row)
    if (failed > every.length * TOO_MANY_FAILED || row.open == null || row.open > TOO_SLOW_MS) { stopped = n !== people.at(-1); break }
  }
  return { wakeMs, rows, stopped }
}
