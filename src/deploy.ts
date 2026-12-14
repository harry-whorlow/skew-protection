import { RELEASE } from './release'
import { deployColor, deployLabel } from './deploy-color'

// Identity of the deploy this bundle was built for. A build-hook redeploy of
// the same commit keeps RELEASE but gets a new DEPLOY_ID, so the banner
// colour and the skew check key off the deploy, not the release number.
export const DEPLOY_ID = __BUILD__.deployId
export const DEPLOY_LABEL = deployLabel(DEPLOY_ID)
export const DEPLOY_COLOR = deployColor(DEPLOY_ID, RELEASE)
