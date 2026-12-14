import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import { deployColor, deployLabel } from '../src/deploy-color'

type Build = { deployId: string; commit: string; builtAt?: string }

// Draws an SVG badge per deploy into src/generated/ before Vite resolves any
// imports. The app imports them like any other asset, so they get a content
// hash (new deploy, new file name) and go through renderBuiltUrl, which adds
// the ?dpl= skew-protection query. Two files, so the <img src> path and the
// CSS url() path are separate requests and can't satisfy each other from the
// browser cache.
export const BADGES = {
  img: 'deploy-badge-img.svg',
  css: 'deploy-badge-css.svg',
} as const

export function deployBadges(build: Build, release: number): Plugin {
  return {
    name: 'skew-demo:deploy-badges',
    config() {
      const dir = path.resolve(import.meta.dirname, '../src/generated')
      fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(
        path.join(dir, BADGES.img),
        drawBadge(build, release, 'Image asset · <img src>'),
      )
      fs.writeFileSync(
        path.join(dir, BADGES.css),
        drawBadge(build, release, 'Image asset · CSS url()'),
      )
      // Vite inlines small assets as data: URIs (in dev too), which never hit
      // the network. Keep the badges as real files; other assets keep the
      // default.
      return {
        build: {
          assetsInlineLimit: (file: string) =>
            file.includes('/generated/deploy-badge-') ? false : undefined,
        },
      }
    },
  }
}

const escape = (s: string) =>
  s.replace(
    /[<>&"']/g,
    (c) =>
      ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  )

// Matches the deploy banner: deploy colour, soft white sheen, uppercase
// eyebrow, bold title, monospace meta line.
function drawBadge(build: Build, release: number, eyebrow: string) {
  const color = deployColor(build.deployId, release)
  const meta = `release ${release} · commit ${build.commit} · built ${build.builtAt ?? 'dev'}`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="120" viewBox="0 0 480 120" role="img" aria-label="Deploy ${escape(deployLabel(build.deployId))}">
  <defs>
    <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0.14"/>
      <stop offset="0.6" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="480" height="120" rx="12" fill="${color}"/>
  <rect width="480" height="120" rx="12" fill="url(#sheen)"/>
  <g fill="#fff" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif">
    <text x="22" y="34" font-size="11" font-weight="600" letter-spacing="0.9" opacity="0.85">${escape(eyebrow.toUpperCase())}</text>
    <text x="22" y="70" font-size="28" font-weight="700">Deploy <tspan font-family="ui-monospace, 'SF Mono', Menlo, Consolas, monospace">${escape(deployLabel(build.deployId))}</tspan></text>
    <text x="22" y="98" font-size="11" opacity="0.9" font-family="ui-monospace, 'SF Mono', Menlo, Consolas, monospace">${escape(meta)}</text>
  </g>
</svg>
`
}
