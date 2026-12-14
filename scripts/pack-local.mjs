#!/usr/bin/env node
// Builds the TanStack Router/Start packages from a local checkout, packs them
// into ./vendor as tarballs, and points package.json (deps + overrides) at them.
//
// Tarballs are committed so Netlify's remote build installs exactly the local
// code. File names carry a content hash so npm's lockfile updates whenever the
// code changes.
//
// Usage: npm run pack-local [-- --router-dir /path/to/router] [-- --skip-build]
//                           [-- --vite-tgz /path/to/vite.tgz]

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const args = process.argv.slice(2)
const argValue = (flag) => {
  const i = args.indexOf(flag)
  return i === -1 ? undefined : args[i + 1]
}

const root = path.resolve(import.meta.dirname, '..')
const routerDir = path.resolve(
  argValue('--router-dir') ??
    process.env.TANSTACK_ROUTER_DIR ??
    path.join(os.homedir(), 'tanstack/router'),
)
const skipBuild = args.includes('--skip-build')
const vendorDir = path.join(root, 'vendor')

// Direct dependencies of the app; everything they reach inside the router
// workspace is packed too.
const ENTRY = ['@tanstack/react-start', '@tanstack/react-router']

const run = (cmd, cmdArgs, cwd) =>
  execFileSync(cmd, cmdArgs, {
    cwd,
    stdio: 'inherit',
    env: { ...process.env, CI: '1', NX_DAEMON: 'false' },
  })

// Map workspace package name -> directory.
const workspace = new Map()
for (const dir of fs.readdirSync(path.join(routerDir, 'packages'))) {
  const pkgPath = path.join(routerDir, 'packages', dir, 'package.json')
  if (!fs.existsSync(pkgPath)) {
    continue
  }
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
  workspace.set(pkg.name, { dir: path.dirname(pkgPath), pkg })
}

const closure = new Set()
const queue = [...ENTRY]
while (queue.length) {
  const name = queue.pop()
  if (closure.has(name) || !workspace.has(name)) {
    continue
  }
  closure.add(name)
  const { pkg } = workspace.get(name)
  for (const dep of Object.keys({
    ...pkg.dependencies,
    ...pkg.peerDependencies,
    ...pkg.optionalDependencies,
  })) {
    queue.push(dep)
  }
}

console.log(`Router checkout: ${routerDir}`)
console.log(
  `Branch: ${execFileSync('git', ['branch', '--show-current'], { cwd: routerDir }).toString().trim()} @ ${execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: routerDir }).toString().trim()}`,
)
console.log(`Packing ${closure.size} packages`)

if (!skipBuild) {
  run(
    'pnpm',
    [
      'nx',
      'run-many',
      '-p',
      ENTRY.join(','),
      '-t',
      'build',
      '--skipRemoteCache',
    ],
    routerDir,
  )
}

fs.rmSync(vendorDir, { recursive: true, force: true })
fs.mkdirSync(vendorDir, { recursive: true })
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tsr-pack-'))

const specs = {}
for (const name of [...closure].sort()) {
  const { dir } = workspace.get(name)
  const out = execFileSync('pnpm', ['pack', '--pack-destination', tmp], {
    cwd: dir,
  })
    .toString()
    .trim()
    .split('\n')
    .pop()
  const tarball = path.isAbsolute(out) ? out : path.join(tmp, path.basename(out))
  const hash = createHash('sha256')
    .update(fs.readFileSync(tarball))
    .digest('hex')
    .slice(0, 8)
  const file = `${name.replace('@', '').replace('/', '-')}-${hash}.tgz`
  fs.renameSync(tarball, path.join(vendorDir, file))
  specs[name] = `file:vendor/${file}`
  console.log(`  ${name} -> vendor/${file}`)
}
fs.rmSync(tmp, { recursive: true, force: true })

// Optional prebuilt Vite tarball (e.g. an unreleased Vite PR the router branch
// depends on). The app builds with its own Vite, so it must use the same one.
const viteTgz = argValue('--vite-tgz') ?? process.env.VITE_TGZ
if (viteTgz) {
  const src = path.resolve(viteTgz)
  const hash = createHash('sha256')
    .update(fs.readFileSync(src))
    .digest('hex')
    .slice(0, 8)
  const file = `vite-${hash}.tgz`
  fs.copyFileSync(src, path.join(vendorDir, file))
  specs.vite = `file:vendor/${file}`
  console.log(`  vite -> vendor/${file} (from ${src})`)
}

const pkgPath = path.join(root, 'package.json')
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
for (const name of ENTRY) {
  pkg.dependencies[name] = specs[name]
}
if (specs.vite) {
  pkg.devDependencies.vite = specs.vite
}
// npm requires an override for a direct dependency to match its spec exactly.
pkg.overrides = { ...specs }
fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`)

// Regenerate the lockfile. When updating an existing lock, npm resolves
// relative `file:` overrides from the dependent package's folder and fails.
fs.rmSync(path.join(root, 'package-lock.json'), { force: true })
fs.rmSync(path.join(root, 'node_modules'), { recursive: true, force: true })
run('npm', ['install', '--no-audit', '--no-fund'], root)
console.log('\nDone. Commit package.json, package-lock.json and vendor/.')
