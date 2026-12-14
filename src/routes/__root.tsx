/// <reference types="vite/client" />
import type { CSSProperties } from 'react'
import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
} from '@tanstack/react-router'
import { RELEASE } from '~/release'
import { DEPLOY_COLOR, DEPLOY_ID, DEPLOY_LABEL } from '~/deploy'
import appCss from '~/styles.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: `Skew demo – deploy ${DEPLOY_LABEL}` },
      // Read by latestDeploy() to tell which deploy is currently live.
      { name: 'deploy-id', content: DEPLOY_ID },
    ],
    links: [{ rel: 'stylesheet', href: appCss }],
  }),
  component: RootComponent,
})

function RootComponent() {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body style={{ '--deploy': DEPLOY_COLOR } as CSSProperties}>
        <div className="page">
          <header className="banner">
            <div className="banner-eyebrow">This tab is running</div>
            <div className="banner-title">
              Deploy <span className="mono">{DEPLOY_LABEL}</span>
              <span className="chip">release {RELEASE}</span>
            </div>
            <div className="banner-meta">
              <div>
                <span>deploy</span> {__BUILD__.deployId}
              </div>
              <div>
                <span>commit</span> {__BUILD__.commit}
              </div>
              <div>
                <span>built</span> {__BUILD__.builtAt}
              </div>
            </div>
          </header>
          <nav className="nav">
            <Link
              to="/"
              activeOptions={{ exact: true }}
              activeProps={{ className: 'active' }}
            >
              Home
            </Link>
            <Link to="/split" activeProps={{ className: 'active' }}>
              Code-split route
            </Link>
          </nav>
          <Outlet />
        </div>
        <Scripts />
      </body>
    </html>
  )
}
