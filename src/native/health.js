// Galaxy Watch (and any Wear OS watch) -> Samsung Health / Fit -> Health Connect -> this app -> RepCheck.
// Only runs inside the Android app; on the web NATIVE is false and nothing here loads the plugin.
import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { Health } from '@capgo/capacitor-health'
import { api } from '../api'
import { useAuth } from '../store'

export const NATIVE = Capacitor.isNativePlatform()
// Samsung Health's own sleep score and steps, when the app was built with Samsung's SDK.
const SamsungHealth = registerPlugin('SamsungHealth')
export const APK_URL = 'https://github.com/Sai-Sourabh/repcheck-web/releases/latest/download/RepCheck.apk'

const LAST_SYNC = 'repcheck-health-last-sync'
const AUTO_EVERY_MS = 30 * 60 * 1000
const FIRST_DAYS = 30 // Health Connect lets an app read about the last 30 days.
const LATER_DAYS = 3
const READ = ['steps', 'sleep']
// The plugin object is a proxy that turns any property into a native call, including `then`.
// Returning it from a promise (async function, .then) makes the promise wait on a native "then"
// that never answers. So it is imported directly and never returned from a promise.

/** Health Connect sometimes never answers. Give each call a time limit and say which step stalled. */
const within = (promise, seconds, message) => Promise.race([
  promise,
  new Promise((_, reject) => setTimeout(() => reject(new Error(message)), seconds * 1000)),
])
const NO_ANSWER = 'Health Connect did not answer. Open the Health Connect app once (or Samsung Health), then come back and try again.'

const pad = (n) => String(n).padStart(2, '0')
/** Local date as yyyy-mm-dd. */
export const localDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
/** ISO time with the phone's own offset, so the server dates a night by the morning it ended locally. */
export function localIso(input) {
  const d = new Date(input)
  const offset = -d.getTimezoneOffset()
  const sign = offset >= 0 ? '+' : '-'
  const abs = Math.abs(offset)
  return `${localDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
}

export const SAMSUNG_HEALTH = 'com.sec.android.app.shealth'
export const GOOGLE_FIT = 'com.google.android.apps.fitness'
const NAMES = { [SAMSUNG_HEALTH]: 'Samsung Health', [GOOGLE_FIT]: 'Google Fit', 'com.strava': 'Strava', 'com.myfitnesspal.android': 'MyFitnessPal' }
/** A readable name for the app that wrote a record; never the raw package id. */
export function sourceName(id) {
  if (!id) return 'Other app'
  if (NAMES[id]) return NAMES[id]
  if (id.startsWith('com.android.healthconnect.phone')) return 'This phone (Health Connect)'
  if (/shealth|samsung/i.test(id)) return 'Samsung Health'
  if (/google/i.test(id)) return 'Google app'
  // com.vendor.appname -> Appname
  const last = id.split('.').filter((p) => !/^(com|org|net|android|app|apps|phone)$/i.test(p) && !/^[0-9a-f]{6,}$/i.test(p)).pop()
  return last ? last.charAt(0).toUpperCase() + last.slice(1) : 'Other app'
}

/**
 * Steps per day, split by what counted them. Health Connect tags each record with the device:
 * a Galaxy Watch writes its own records (device "watch") and Samsung Health also writes the
 * phone's pedometer (device "phone"), so taking every Samsung record over-counts the watch.
 */
export function stepsBySource(rawSamples) {
  const days = new Map()
  for (const s of rawSamples || []) {
    const day = localDate(new Date(s.startDate))
    const d = days.get(day) || { watchApps: {}, samsung: 0, fit: 0, other: 0, apps: {} }
    const v = s.value || 0
    if (s.deviceType === 'watch') d.watchApps[s.sourceId || 'unknown'] = (d.watchApps[s.sourceId || 'unknown'] || 0) + v
    if (s.sourceId === SAMSUNG_HEALTH || /shealth/i.test(s.sourceId || '')) d.samsung += v
    else if (s.sourceId === GOOGLE_FIT) d.fit += v
    else d.other += v
    const label = `${s.sourceId || 'unknown'}|${s.deviceType || ''}`
    d.apps[label] = (d.apps[label] || 0) + v
    days.set(day, d)
  }
  // One app's watch records only (the one with most), so two apps copying the same watch aren't added.
  for (const d of days.values()) d.watch = Math.max(0, ...Object.values(d.watchApps))
  return days
}

/** Which count a day uses: watch-only records, else Samsung Health, else Google Fit, else Health Connect's total. */
function choose(d, total) {
  if (d?.watch > 0) return { used: 'watch', count: d.watch }
  if (d?.samsung > 0) return { used: 'Samsung Health', count: d.samsung }
  if (d?.fit > 0) return { used: 'Google Fit', count: d.fit }
  return { used: 'Health Connect total', count: total || 0 }
}

/** One source per day, never added together. */
export function pickSteps(rawSamples, buckets) {
  const days = stepsBySource(rawSamples)
  return (buckets || []).map((b) => {
    const date = localDate(new Date(b.startDate))
    return { date, count: Math.round(choose(days.get(date), b.value).count) }
  })
}

const DEVICE = { watch: 'watch', phone: 'phone' }

/** Today's steps by app and device, and which one was used, for the sync panel. */
export function todaySources(rawSamples) {
  const d = stepsBySource(rawSamples).get(localDate(new Date()))
  if (!d) return null
  const named = new Map()
  for (const [label, steps] of Object.entries(d.apps)) {
    const [id, device] = label.split('|')
    const name = DEVICE[device] ? `${sourceName(id)} (${DEVICE[device]})` : sourceName(id)
    named.set(name, (named.get(name) || 0) + steps)
  }
  return { used: choose(d).used, apps: [...named].map(([name, steps]) => ({ name, steps: Math.round(steps) })).sort((a, b) => b.steps - a.steps) }
}

/** Turns plugin results into the body POST /api/sync/health takes. */
export function toSyncBody(sleepSamples, stepBuckets, stepSamples = []) {
  const sleep = []
  for (const sample of sleepSamples) {
    if (sample.stages?.length) {
      for (const stage of sample.stages) sleep.push({ start: localIso(stage.startDate), end: localIso(stage.endDate), stage: stage.stage })
    } else {
      sleep.push({ start: localIso(sample.startDate), end: localIso(sample.endDate), stage: sample.sleepState || 'asleep' })
    }
  }
  const steps = pickSteps(stepSamples, stepBuckets)
  return { source: 'HEALTH_CONNECT', steps, sleep }
}

/**
 * Samsung Health's own numbers win over Health Connect's: its daily step totals, and its sleep
 * score for each night (keyed by the date the night ended).
 */
/** With Samsung Health connected, sleep is only ever Samsung's own nights: nothing is worked out from samples. */
export function withSamsung(body, samsung) {
  if (!samsung) return body
  const steps = (samsung.steps || []).filter((d) => d.count > 0)
  return { ...body, steps: steps.length ? steps : body.steps, sleep: [], watchNights: samsung.nights || [] }
}

/** { installed, granted }, or nulls when the app has no Samsung Health support. */
export async function samsungStatus() {
  if (!NATIVE) return { installed: false, granted: false }
  try { return await within(SamsungHealth.status(), 8, 'no answer') } catch { return { installed: false, granted: false } }
}

const readLast = () => { try { return Number(localStorage.getItem(LAST_SYNC)) || 0 } catch { return 0 } }
const writeLast = (t) => { try { localStorage.setItem(LAST_SYNC, String(t)) } catch { /* private mode */ } }
export const lastSyncedAt = () => readLast() || null

export async function healthStatus() {
  const availability = await within(Health.isAvailable(), 8, `${NO_ANSWER} (Step: checking Health Connect is installed.)`)
  if (!availability.available) return { available: false, reason: availability.reason, connected: false }
  const auth = await within(Health.checkAuthorization({ read: READ }), 8, `${NO_ANSWER} (Step: checking permissions.)`)
  return { available: true, connected: READ.every((t) => auth.readAuthorized.includes(t)) }
}

export async function connectHealth() {
  const auth = await Health.requestAuthorization({ read: READ })
  const samsung = await samsungStatus()
  if (samsung.installed && !samsung.granted) {
    try { await SamsungHealth.connect() } catch { /* Developer Mode off or declined: Health Connect alone */ }
  }
  return READ.every((t) => auth.readAuthorized.includes(t))
}

/** The last native error the app recorded (crash or Samsung Health failure), or null. */
export async function lastNativeError() {
  if (!NATIVE) return null
  try { return (await within(SamsungHealth.lastError(), 5, 'no answer')).text || null } catch { return null }
}

/** Asks Samsung Health for the sleep score and steps. { granted } */
export const connectSamsung = () => SamsungHealth.connect()

export const openHealthSettings = () => Health.openHealthConnectSettings()

export async function syncHealth(onStep = () => {}) {
  onStep('Reading your watch data from Health Connect…')
  const days = readLast() ? LATER_DAYS : FIRST_DAYS
  const now = new Date()
  const from = new Date(now)
  from.setHours(0, 0, 0, 0)
  from.setDate(from.getDate() - (days - 1))
  // Sleep that ended this morning started last night, so look back one extra day.
  const sleepFrom = new Date(from.getTime() - 24 * 60 * 60 * 1000)
  const [sleep, steps, stepSamples] = await within(Promise.all([
    Health.readSamples({ dataType: 'sleep', startDate: sleepFrom.toISOString(), endDate: now.toISOString(), limit: 1000 }),
    Health.queryAggregated({ dataType: 'steps', startDate: from.toISOString(), endDate: now.toISOString(), bucket: 'day', aggregation: 'sum' }),
    Health.readSamples({ dataType: 'steps', startDate: from.toISOString(), endDate: now.toISOString(), limit: 50000 }),
  ]), 25, 'Reading from Health Connect took too long. Make sure Samsung Health is set to share sleep and steps with Health Connect, then try again.')
  let samsung = null
  if ((await samsungStatus()).granted) {
    onStep('Reading your sleep score and steps from Samsung Health…')
    try {
      samsung = await within(SamsungHealth.read({ days }), 20, 'Samsung Health took too long.')
    } catch (e) {
      throw new Error(`Couldn't read Samsung Health: ${e?.message || e}. Nothing was changed.`)
    }
    if (!Array.isArray(samsung?.nights)) throw new Error('Update RepCheck from the banner (or the APK link) to read sleep from Samsung Health. Nothing was changed.')
  }
  onStep('Sending to RepCheck…')
  const sources = todaySources(stepSamples.samples)
  if (samsung && sources) sources.used = 'Samsung Health'
  const result = await within(api.syncHealth(withSamsung(toSyncBody(sleep.samples, steps.samples, stepSamples.samples), samsung)), 75, 'RepCheck took too long to answer. The server may be waking up; try again in a minute.')
  writeLast(Date.now())
  return { ...result, sources }
}

const CHANGED = ['sleep', 'sync-status', 'steps-week', 'streaks', 'cardio']

/** In the Android app: sync on open and when the app comes back, at most every 30 minutes. */
export function useHealthAutoSync() {
  const queryClient = useQueryClient()
  const token = useAuth((s) => s.token)
  useEffect(() => {
    if (!NATIVE || !token) return undefined
    let stopped = false
    const run = async () => {
      if (Date.now() - readLast() < AUTO_EVERY_MS) return
      try {
        const status = await healthStatus()
        if (!status.connected || stopped) return
        await syncHealth()
        CHANGED.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }))
      } catch {
        // Quiet: the Watch sync panel shows errors when the user syncs by hand.
      }
    }
    run()
    let listener
    import('@capacitor/app').then(({ App }) => App.addListener('resume', run)).then((l) => { listener = l })
    return () => { stopped = true; listener?.remove() }
  }, [token, queryClient])
}

export const invalidateAfterSync = (queryClient) => CHANGED.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }))
