/// <reference types="vite/client" />
import type { CSSProperties } from "react";
import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
} from "@tanstack/react-router";
import { RELEASE } from "~/release";
import { DEPLOY_COLOR, DEPLOY_ID, DEPLOY_LABEL } from "~/deploy";
import { DeployControl } from "~/components/DeployControl";
import {
  LiveDeployProvider,
  NewDeployIndicator,
  PollStatus,
} from "~/components/LiveDeploy";
import appCss from "~/styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: `Skew demo – deploy ${DEPLOY_LABEL}` },
      // Read by latestDeploy() to tell which deploy is currently live.
      { name: "deploy-id", content: DEPLOY_ID },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  component: RootComponent,
});

// "2026-12-14T21:30:57.863Z" -> "2026-12-14 21:30 UTC". Done by hand rather
// than with toLocaleString so server and client render the same text.
function formatBuiltAt(iso: string) {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(iso);
  return m ? `${m[1]} ${m[2]} UTC` : iso;
}

function RootComponent() {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body style={{ "--deploy": DEPLOY_COLOR } as CSSProperties}>
        <LiveDeployProvider>
          <div className="page">
            {/* Wide screens: sticky left column, so the deploy controls stay
              in view while the tests on the right grow. */}
            <aside className="sidebar">
              <div className="intro">
                <h1>Skew protection demo</h1>
                <p className="lede">
                  Start a new deploy from the panel below, then keep using this
                  tab without reloading. With skew protection it keeps talking
                  to the deploy it was loaded from.
                </p>
              </div>

              <header className="banner">
                <NewDeployIndicator />
                <div className="banner-eyebrow">This tab is running</div>
                <div className="banner-title">
                  Deploy <span className="mono">{DEPLOY_LABEL}</span>
                  <span className="chip">release {RELEASE}</span>
                </div>
                <dl className="banner-meta">
                  <dt>Live</dt>
                  <dd>
                    <PollStatus />
                  </dd>
                  <dt>Deploy</dt>
                  <dd>{__BUILD__.deployId}</dd>
                  <dt>Commit</dt>
                  <dd>{__BUILD__.commit}</dd>
                  <dt>Built</dt>
                  <dd title={__BUILD__.builtAt}>
                    {formatBuiltAt(__BUILD__.builtAt)}
                  </dd>
                </dl>
                <DeployControl />
              </header>
            </aside>

            <div className="content">
              <nav className="nav">
                <Link
                  to="/"
                  activeOptions={{ exact: true }}
                  activeProps={{ className: "active" }}
                >
                  Home
                </Link>
                <Link to="/split" activeProps={{ className: "active" }}>
                  Code-split route
                </Link>
              </nav>
              <Outlet />
            </div>
          </div>
        </LiveDeployProvider>
        <Scripts />
      </body>
    </html>
  );
}
