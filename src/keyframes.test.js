import fs from 'node:fs'
import path from 'node:path'
import { expect, it } from 'vitest'

const styles = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) =>
  f.isDirectory() ? styles(path.join(dir, f.name)) : f.name.endsWith('.css') ? [path.join(dir, f.name)] : [])

// All the styles share one page: a second animation of the same name takes over the first.
// It once turned the green ring around Start purple.
it('gives every animation its own name', () => {
  const names = styles(import.meta.dirname).flatMap((f) => [...fs.readFileSync(f, 'utf8').matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]))
  expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([])
})
