import { RELEASE } from './release'

// Identity of the deploy this bundle was built for. A build-hook redeploy of
// the same commit keeps RELEASE but gets a new DEPLOY_ID, so the banner
// colour and the skew check key off the deploy, not the release number.
export const DEPLOY_ID = __BUILD__.deployId
export const DEPLOY_LABEL = DEPLOY_ID === 'local' ? 'local' : DEPLOY_ID.slice(-6)

function hue(s: string) {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h % 360
}

export const DEPLOY_COLOR = `hsl(${hue(`${DEPLOY_ID}:${RELEASE}`)} 70% 40%)`
