/// <reference types="vite/client" />
import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
} from '@tanstack/react-router'
import { RELEASE, RELEASE_COLOR } from '~/release'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: `Skew demo – release ${RELEASE}` },
    ],
  }),
  component: RootComponent,
})

function RootComponent() {
  return (
    <html>
      <head>
        <HeadContent />
      </head>
      <body
        style={{
          fontFamily: 'system-ui, sans-serif',
          margin: 0,
          padding: 24,
          maxWidth: 760,
        }}
      >
        <header
          style={{
            background: RELEASE_COLOR,
            color: 'white',
            padding: '12px 16px',
            borderRadius: 8,
          }}
        >
          <strong>This tab is running client release {RELEASE}</strong>
          <div style={{ fontSize: 13, opacity: 0.9 }}>
            deploy {__BUILD__.deployId} · commit {__BUILD__.commit} · built{' '}
            {__BUILD__.builtAt}
          </div>
        </header>
        <nav style={{ display: 'flex', gap: 16, margin: '16px 0' }}>
          <Link to="/">Home</Link>
          <Link to="/split">Code-split route</Link>
        </nav>
        <Outlet />
        <Scripts />
      </body>
    </html>
  )
}
