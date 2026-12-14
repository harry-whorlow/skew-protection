// Pure helpers shared by the app (src/deploy.ts) and the build-time badge
// plugin (plugins/deploy-badges.ts), so the banner and the generated images
// always agree on a deploy's colour and short label.

function hue(s: string) {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h % 360
}

export const deployColor = (deployId: string, release: number) =>
  `hsl(${hue(`${deployId}:${release}`)} 70% 40%)`

// Netlify's dev tooling sets DEPLOY_ID to "0"; show that as local too.
export const deployLabel = (deployId: string) =>
  deployId === 'local' || deployId === '0' ? 'local' : deployId.slice(-6)
