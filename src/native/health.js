// Galaxy Watch (and any Wear OS watch) -> Samsung Health / Fit -> Health Connect -> this app -> RepCheck.
// Only runs inside the Android app; on the web NATIVE is false and nothing here loads the plugin.
import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Capacitor } from '@capacitor/core'
import { Health } from '@capgo/capacitor-health'
import { api } from '../api'
import { useAuth } from '../store'

export const NATIVE = Capacitor.isNativePlatform()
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

/** Samsung Health counts the watch (and any app whose records come from a watch); Google Fit counts the phone. */
const isWatch = (s) => s.sourceId === SAMSUNG_HEALTH || s.deviceType === 'watch' || /shealth|wear/i.test(s.sourceId || '')

/** Steps per day per app, from raw Health Connect records. */
export function stepsBySource(rawSamples) {
  const days = new Map()
  for (const s of rawSamples || []) {
    const day = localDate(new Date(s.startDate))
    const key = isWatch(s) ? 'watch' : s.sourceId === GOOGLE_FIT ? 'fit' : 'other'
    const d = days.get(day) || { watch: 0, fit: 0, other: 0, apps: {} }
    d[key] += s.value || 0
    d.apps[s.sourceId || 'unknown'] = (d.apps[s.sourceId || 'unknown'] || 0) + (s.value || 0)
    days.set(day, d)
  }
  return days
}

/**
 * One source per day, never added together: the watch when it has steps that day,
 * otherwise Google Fit, otherwise Health Connect's own total.
 */
export function pickSteps(rawSamples, buckets) {
  const days = stepsBySource(rawSamples)
  return (buckets || []).map((b) => {
    const date = localDate(new Date(b.startDate))
    const d = days.get(date)
    const count = d?.watch > 0 ? d.watch : d?.fit > 0 ? d.fit : (b.value || 0)
    return { date, count: Math.round(count) }
  })
}

/** Today's steps by app, and which one was used, for the sync panel. */
export function todaySources(rawSamples) {
  const d = stepsBySource(rawSamples).get(localDate(new Date()))
  if (!d) return null
  const used = d.watch > 0 ? 'watch' : d.fit > 0 ? 'Google Fit' : 'Health Connect total'
  const named = new Map()
  for (const [id, steps] of Object.entries(d.apps)) named.set(sourceName(id), (named.get(sourceName(id)) || 0) + steps)
  return { used, apps: [...named].map(([name, steps]) => ({ name, steps: Math.round(steps) })).sort((a, b) => b.steps - a.steps) }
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
  return READ.every((t) => auth.readAuthorized.includes(t))
}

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
  onStep('Sending to RepCheck…')
  const sources = todaySources(stepSamples.samples)
  const result = await within(api.syncHealth(toSyncBody(sleep.samples, steps.samples, stepSamples.samples)), 75, 'RepCheck took too long to answer. The server may be waking up; try again in a minute.')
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
