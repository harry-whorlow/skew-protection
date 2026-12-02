#!/usr/bin/env node
// Makes a visible code change (new release number + colour), commits it and
// pushes, which triggers a Netlify deploy from git.
//
// Usage: npm run bump [-- --no-push]

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const file = path.join(root, 'src/release.ts')
const src = fs.readFileSync(file, 'utf8')
const current = Number(/RELEASE = (\d+)/.exec(src)?.[1] ?? 0)
const next = current + 1
const hue = (next * 67) % 360

fs.writeFileSync(
  file,
  `// Bumped by scripts/bump.mjs. Each bump changes the client and server bundles.
export const RELEASE = ${next}
export const RELEASE_COLOR = 'hsl(${hue} 70% 45%)'
`,
)

const git = (...a) => execFileSync('git', a, { cwd: root, stdio: 'inherit' })
git('add', 'src/release.ts')
git('commit', '-m', `release ${next}`)
if (!process.argv.includes('--no-push')) {
  git('push')
}
console.log(`\nRelease ${next} pushed. Keep your old tab open while Netlify deploys.`)
