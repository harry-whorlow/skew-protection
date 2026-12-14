import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import { RELEASE } from './release'

// Which deploy actually handled the request. With skew protection an old tab
// keeps reaching the old deploy's function, so the deploy ID stays the same.
const servedBy = (method: 'GET' | 'POST') => ({
  method,
  release: RELEASE,
  deployId: __BUILD__.deployId,
  commit: __BUILD__.commit,
  receivedDeployHeader: getRequestHeader('x-netlify-deploy-id') ?? null,
  servedAt: new Date().toISOString(),
})

export const whoServedMe = createServerFn({ method: 'POST' }).handler(() =>
  servedBy('POST'),
)

// GET server functions send their payload in the query string rather than the
// body, but carry the deploy ID the same way (the X-Netlify-Deploy-ID header).
// Also used by the /split route's loader, so it runs during client navigation.
export const whoServedMeGet = createServerFn({ method: 'GET' }).handler(() =>
  servedBy('GET'),
)

// Which deploy is live right now. This function runs on the tab's own (possibly
// old) deploy, but its server-side fetch of the site carries no skew-protection
// pinning, so Netlify serves the currently published deploy. That deploy's ID
// is read from the <meta name="deploy-id"> tag.
//
// Only Netlify's own URL variable is used, never the request's Host header, so
// callers can't point this fetch somewhere else. The result is cached for a
// few seconds per function instance, and concurrent callers share one fetch, so
// polling or spamming this doesn't render the site once per request.
const LATEST_TTL_MS = 2_000
let latestCache: { deployId: string | null; at: number } | null = null
let latestInFlight: Promise<string | null> | null = null

async function fetchLiveDeployId() {
  const origin = process.env.URL
  if (!origin) throw new Error('URL is not set (only available on Netlify)')
  const url = new URL('/', origin)
  url.searchParams.set('_', Date.now().toString())
  const res = await fetch(url, {
    cache: 'no-store',
    headers: { 'cache-control': 'no-cache' },
  })
  const html = await res.text()
  return /<meta[^>]*name="deploy-id"[^>]*content="([^"]+)"/.exec(html)?.[1] ?? null
}

export const latestDeploy = createServerFn({ method: 'POST' }).handler(
  async () => {
    // Locally there is no site to ask; say so instead of throwing on every poll.
    if (!process.env.URL) return { deployId: null, available: false }
    if (!latestCache || Date.now() - latestCache.at > LATEST_TTL_MS) {
      latestInFlight ??= fetchLiveDeployId().finally(() => {
        latestInFlight = null
      })
      latestCache = { deployId: await latestInFlight, at: Date.now() }
    }
    return { deployId: latestCache.deployId, available: true }
  },
)

// Compares in constant time, so response timing doesn't leak how much of the
// password was right. Hashing first makes both inputs the same length.
async function passwordMatches(given: string, expected: string) {
  const { createHash, timingSafeEqual } = await import('node:crypto')
  const hash = (v: string) => createHash('sha256').update(v).digest()
  return timingSafeEqual(hash(given), hash(expected))
}

// Starts a fresh Netlify deploy of the current commit, so the presenter can
// create skew live. Both secrets are set in the Netlify UI, never in git:
// NETLIFY_BUILD_HOOK (the hook URL) and DEPLOY_PASSWORD (asked for in the UI).
export const triggerDeploy = createServerFn({ method: 'POST' })
  .validator((input: { password: string }) => {
    if (typeof input?.password !== 'string') throw new Error('Bad request')
    return { password: input.password.slice(0, 200) }
  })
  .handler(async ({ data }) => {
    const hook = process.env.NETLIFY_BUILD_HOOK
    const expected = process.env.DEPLOY_PASSWORD
    if (!hook || !expected) {
      throw new Error('Deploys are not configured for this site')
    }
    if (!(await passwordMatches(data.password, expected))) {
      // Slows down guessing; a wrong password never reaches the build hook.
      await new Promise((r) => setTimeout(r, 1000))
      return { ok: false as const }
    }
    const url = new URL(hook)
    url.searchParams.set('trigger_title', 'Triggered from the demo app')
    const res = await fetch(url, { method: 'POST', body: '{}' }).catch(
      () => null,
    )
    if (!res?.ok) {
      throw new Error(`Build hook failed (${res?.status ?? 'network error'})`)
    }
    return { ok: true as const, triggeredAt: new Date().toISOString() }
  })
