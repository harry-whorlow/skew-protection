import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import { RELEASE } from './release'

// Returns which deploy actually handled the request. With skew protection an
// old tab keeps reaching the old deploy's function, so RELEASE stays the same.
export const whoServedMe = createServerFn({ method: 'POST' }).handler(() => ({
  release: RELEASE,
  deployId: __BUILD__.deployId,
  commit: __BUILD__.commit,
  receivedDeployHeader: getRequestHeader('x-netlify-deploy-id') ?? null,
  servedAt: new Date().toISOString(),
}))
