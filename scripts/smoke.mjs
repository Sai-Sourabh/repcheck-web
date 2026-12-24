// Clicks through the app in demo mode and fails on any page error.
// Run after `npm run build`: node scripts/smoke.mjs
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'

const PORT = 4179, BASE = `http://localhost:${PORT}`
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let failed = false
const fail = (msg) => { failed = true; console.error(`✗ ${msg}`) }

try {
  for (let i = 0; i < 40; i++) { try { await fetch(BASE); break } catch { await wait(250) } }
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {})
  const run = async (name, viewport, steps) => {
    const context = await browser.newContext({ viewport }) // fresh storage, so steps don't share a half-done workout
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    try { await steps(page) } catch (e) { errors.push(e.message); if (process.env.SMOKE_SHOTS) await page.screenshot({ path: `${process.env.SMOKE_SHOTS}/${name.replace(/\W+/g, '-')}.png` }).catch(() => {}) }
    if (errors.length) fail(`${name}: ${errors.join(' | ')}`); else console.log(`✓ ${name}`)
    await context.close()
  }
  const phone = { width: 390, height: 844 }, desktop = { width: 1440, height: 900 }

  for (const path of ['/', '/log', '/history', '/progress', '/plans', '/activity', '/settings', '/settings/watch']) {
    await run(`opens ${path}`, desktop, async (p) => { await p.goto(BASE + path); await p.waitForTimeout(1200) })
  }
  await run('starts an empty workout', phone, async (p) => {
    await p.goto(`${BASE}/log`); await p.getByRole('button', { name: 'Start an empty workout' }).click()
    await p.getByText(/add exercise/i).first().waitFor({ timeout: 3000 })
  })
  await run('starts a workout from Up next', phone, async (p) => {
    await p.goto(BASE); await p.getByRole('button', { name: /^Start / }).first().click()
    await p.waitForURL('**/log', { timeout: 4000 })
  })
  await run('opens and closes a lift sheet', phone, async (p) => {
    await p.goto(BASE); await p.waitForTimeout(1200)
    await p.locator('button:has-text("Bench press")').first().click()
    await p.getByRole('dialog').waitFor({ timeout: 3000 })
    await p.keyboard.press('Escape'); await p.getByRole('dialog').waitFor({ state: 'detached', timeout: 3000 })
  })
  await run('duplicates and moves a plan day', phone, async (p) => {
    await p.goto(`${BASE}/plans`); await p.getByRole('button', { name: 'Edit' }).first().click()
    if (!(await p.getByRole('button', { name: 'Duplicate day' }).isVisible())) await p.getByRole('tab').first().click()
    await p.getByRole('button', { name: 'Duplicate day' }).click()
    await p.getByRole('button', { name: 'Move day earlier' }).click()
  })
  await run('shows a flag when the next set starts', phone, async (p) => {
    await p.goto(`${BASE}/log`); await p.getByRole('button', { name: 'Start an empty workout' }).click()
    await p.getByRole('status').filter({ hasText: /\w/ }).first().waitFor({ timeout: 3000 })
  })
  await run('switches to pounds and logs a set', phone, async (p) => {
    await p.goto(BASE); await p.getByRole('link', { name: 'Settings' }).click()
    await p.getByRole('radio', { name: 'Lbs' }).click(); await p.getByRole('button', { name: /^One pin/ }).click(); await p.getByRole('radio', { name: '10 lbs' }).click()
    await p.getByRole('button', { name: 'Done' }).click(); await p.getByRole('dialog').waitFor({ state: 'detached', timeout: 5000 })
    await p.getByRole('button', { name: 'Back' }).click()
    await p.getByText(/lbs ×/).first().waitFor({ timeout: 3000 })
    await p.getByRole('button', { name: /^Start / }).first().click(); await p.waitForURL('**/log', { timeout: 4000 })
    await p.getByLabel('Set 1 weight in lbs', { exact: true }).fill('137.5'); await p.getByLabel('Set 1 reps', { exact: true }).fill('8')
    await p.getByRole('button', { name: 'Mark set 1 done' }).click()
    await p.getByRole('button', { name: 'Set 1, 137.5 by 8. Change or delete' }).waitFor({ timeout: 3000 })
  })
  await run('carries a changed weight to the next sets', phone, async (p) => {
    await p.goto(BASE); await p.getByRole('button', { name: /^Start / }).first().click(); await p.waitForURL('**/log', { timeout: 4000 })
    await p.getByText(/Last time \d/).first().waitFor({ timeout: 10000 })
    await p.getByLabel('Set 1 weight in kg', { exact: true }).fill('91.5'); await p.getByRole('button', { name: 'Mark set 1 done' }).click()
    const next = await p.getByLabel('Set 2 weight in kg', { exact: true }).inputValue()
    if (next !== '91.5') throw new Error(`set 2 shows ${next}`)
    await p.getByRole('button', { name: /^Set 3, 91.5 by / }).waitFor({ timeout: 3000 })
    await p.getByRole('button', { name: 'Finish', exact: true }).click(); await p.getByRole('button', { name: 'Finish workout' }).click()
    await p.getByRole('button', { name: 'Finish workout' }).waitFor({ state: 'detached', timeout: 5000 })
  })
  await run('edits the big three', phone, async (p) => {
    await p.goto(BASE); await p.getByRole('button', { name: 'Edit', exact: true }).click()
    await p.getByRole('dialog').locator('[aria-haspopup=listbox]').nth(1).click()
    await p.getByRole('option').nth(2).click()
    await p.getByRole('listbox').waitFor({ state: 'detached', timeout: 5000 })
    await p.getByRole('button', { name: 'Done' }).click()
  })
  await run('changes a big three lift from Activity', phone, async (p) => {
    await p.goto(`${BASE}/activity`); await p.getByRole('button', { name: /^Squat/ }).click()
    const option = p.getByRole('option').nth(2), name = await option.innerText(); await option.click()
    await p.getByRole('listbox').waitFor({ state: 'detached', timeout: 5000 })
    await p.getByRole('button', { name: new RegExp(`^${name}`) }).waitFor({ timeout: 3000 })
    await p.getByRole('link', { name: 'Today' }).click(); await p.locator('button', { hasText: name }).first().waitFor({ timeout: 4000 })
  })
  await run('shows a Beat this target on a plan workout', phone, async (p) => {
    await p.goto(`${BASE}/log`); await p.getByRole('button', { name: 'Start', exact: true }).first().click()
    await p.getByText(/Last time \d/).first().waitFor({ timeout: 10000 })
  })
  await run('builds a workout from muscles', phone, async (p) => {
    await p.goto(BASE); await p.getByRole('link', { name: 'Build a workout' }).click() // on in the demo, though it has a plan
    await p.getByRole('button', { name: 'Chest', exact: true }).click()
    await p.locator('[data-glow=chest][data-on=true]').first().waitFor({ timeout: 3000 })
    await p.getByRole('button', { name: 'Next', exact: true }).click(); await p.getByRole('button', { name: 'Build my workout' }).click()
    await p.getByRole('button', { name: /^Swap / }).first().click(); await p.getByRole('option').nth(1).click()
    await p.getByRole('listbox').waitFor({ state: 'detached', timeout: 5000 })
    await p.getByRole('button', { name: 'Start workout' }).click(); await p.waitForURL('**/log', { timeout: 4000 })
  })
  await run('picks a workout date and asks before discarding', phone, async (p) => {
    await p.goto(`${BASE}/log`); await p.getByRole('button', { name: 'Start an empty workout' }).click()
    await p.getByRole('button', { name: 'Finish', exact: true }).click(); await p.locator('button', { hasText: 'Workout date' }).click()
    await p.getByRole('button', { name: 'Previous month' }).click(); await p.locator('[data-date$="-10"]').click()
    await p.locator('button', { hasText: /Workout date: .*10 / }).waitFor({ timeout: 5000 })
    await p.getByRole('button', { name: 'Previous month' }).waitFor({ state: 'detached', timeout: 5000 })
    await p.getByRole('button', { name: 'Discard workout' }).click()
    await p.getByRole('dialog', { name: 'Discard this workout?' }).getByRole('button', { name: 'Discard workout' }).click()
    await p.getByRole('button', { name: 'Start an empty workout' }).waitFor({ timeout: 5000 })
  })
  await run('searches exercises while logging and in the plan editor', phone, async (p) => {
    await p.goto(`${BASE}/log`); await p.getByRole('button', { name: 'Start an empty workout' }).click(); await p.getByRole('button', { name: 'Add exercise' }).click()
    await p.getByLabel('Search all exercises').fill('weighted dips'); await p.getByRole('button', { name: /^Weighted Chest Dip/ }).waitFor({ timeout: 5000 })
    await p.getByLabel('Search all exercises').fill('chest'); await p.getByRole('button', { name: 'Machines' }).click()
    await p.getByRole('button', { name: /^Pec Deck/ }).waitFor({ timeout: 5000 })
    await p.goto(`${BASE}/plans`); await p.getByRole('button', { name: 'Edit' }).first().click()
    if (!(await p.getByLabel('Search all exercises').isVisible())) await p.getByRole('tab').first().click()
    await p.getByLabel('Search all exercises').fill('dips'); await p.getByRole('checkbox', { name: 'Triceps Dip' }).waitFor({ timeout: 5000 })
  })
  await run('switches dark and light mode from settings', phone, async (p) => {
    await p.goto(BASE); await p.getByRole('link', { name: 'Settings' }).click()
    await p.getByRole('radio', { name: 'Light' }).click()
    await p.waitForFunction(() => document.documentElement.dataset.theme === 'light')
  })
  await run('shows the upper vs lower figure on Progress', phone, async (p) => {
    await p.goto(BASE + '/progress'); await p.getByRole('tab', { name: 'Muscles' }).click()
    await p.getByText('A good split is 60% upper').waitFor({ timeout: 10000 })
    await p.getByRole('img', { name: /^Male figure/ }).waitFor({ timeout: 10000 })
    await p.getByRole('link', { name: 'Settings' }).click()
    await p.getByRole('radio', { name: 'Female' }).click()
    await p.getByRole('button', { name: 'Back' }).click()
    await p.getByRole('img', { name: /^Female figure/ }).waitFor({ timeout: 10000 })
  })
  await run('opens the workouts from the streak on Today', phone, async (p) => {
    await p.goto(BASE); await p.getByRole('link', { name: /^Workout streak/ }).click()
    await p.getByText(/workouts logged/).waitFor({ timeout: 10000 })
  })
  await run('opens a lift from Progress and goes back', phone, async (p) => {
    await p.goto(BASE + '/progress'); await p.getByRole('region', { name: 'Up', exact: true }).getByRole('link').first().click()
    await p.getByRole('heading', { name: /^Top set, last \d sessions/ }).waitFor({ timeout: 10000 })
    await p.getByRole('button', { name: 'Back' }).click(); await p.getByRole('tab', { name: 'History' }).click()
    await p.getByText(/workouts logged/).waitFor({ timeout: 10000 })
  })
  await browser.close()
} finally {
  server.kill()
}
process.exit(failed ? 1 : 0)
