import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** Writes /sw.js after a build, with the files that build made. Its version changes only when they do. */
export default function serviceWorker() {
  return {
    name: 'repcheck-service-worker',
    apply: 'build',
    writeBundle({ dir }, bundle) {
      const template = readFileSync(new URL('./sw.js', import.meta.url), 'utf8')
      const files = Object.keys(bundle).filter((f) => /^assets\/.*\.(js|css)$/.test(f)).sort()
      const entry = Object.values(bundle).find((f) => f.type === 'chunk' && f.isEntry).fileName
      const page = readFileSync(join(dir, 'index.html'), 'utf8')
      const version = createHash('sha256').update(template + files.join() + page).digest('hex').slice(0, 10)
      writeFileSync(join(dir, 'sw.js'), template
        .replace('__VERSION__', version)
        .replace('__FILES__', JSON.stringify(files.map((f) => `/${f}`)))
        .replace('__ENTRY__', entry))
    },
  }
}
