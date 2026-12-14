import { createFileRoute } from '@tanstack/react-router'
import { RELEASE } from '~/release'
import { DEPLOY_ID } from '~/deploy'
import { deployLabel } from '~/deploy-color'
import { whoServedMeGet } from '~/serverFns'
import badgeImgUrl from '~/generated/deploy-badge-img.svg?url'

// Code-split: this component lives in its own hashed chunk. After a new deploy
// an old tab still requests the old chunk name. Without skew protection that
// file is gone and navigation fails.
//
// The loader calls a GET server function on every client navigation, so the
// data request is made while the router changes routes, not from a click.
export const Route = createFileRoute('/split')({
  loader: () => whoServedMeGet(),
  // Rerun on every visit, so each navigation makes a fresh request.
  staleTime: 0,
  gcTime: 0,
  component: Split,
})

function Split() {
  const served = Route.useLoaderData()
  const same = served.deployId === DEPLOY_ID

  return (
    <main>
      <p className="page-lede">
        This page's code, its loader data and its images are all fetched on
        navigation, after the page was first loaded.
      </p>

      <div className="card-row">
        <section className="card">
          <h2 className="card-title">Route chunk</h2>
          <div className="note note-ok note-flush">
            <p>
              <strong>This chunk loaded.</strong> It was built for release{' '}
              {RELEASE}, deploy <code>{DEPLOY_ID}</code>.
            </p>
            <small>
              In an old tab after a new deploy, seeing this means the old chunk
              was still served. Without skew protection, navigation here fails.
            </small>
          </div>
        </section>

        <section className="card">
          <h2 className="card-title">Loader data</h2>
          <p className="card-body">
            The route loader called a <code>GET</code> server function. It
            reports which deploy answered.
          </p>
          <ul className="log log-flush">
            <li className={same ? 'ok' : 'skew'}>
              <div className="log-line">
                <span className="badge">{same ? 'same deploy' : 'skew'}</span>
                <span className="method">{served.method}</span>
                server <code>{deployLabel(served.deployId)}</code> (release{' '}
                {served.release}) · client <code>{deployLabel(DEPLOY_ID)}</code>
              </div>
              <small>
                X-Netlify-Deploy-ID: {served.receivedDeployHeader ?? '(none)'} ·{' '}
                {served.servedAt}
              </small>
            </li>
          </ul>
        </section>
      </div>

      <section className="card">
        <h2 className="card-title">Image assets</h2>
        <p className="card-body">
          Two SVGs drawn at build time in this deploy's colour. Both should
          match the banner above. A blank frame means the old file was gone.
        </p>
        <div className="asset-grid">
          <figure className="asset">
            <div className="asset-frame">
              <img src={badgeImgUrl} alt="Deploy badge loaded with img src" />
            </div>
            <figcaption>
              <code>&lt;img src&gt;</code>
            </figcaption>
          </figure>
          <figure className="asset">
            <div className="asset-frame">
              <div
                className="css-badge"
                role="img"
                aria-label="Deploy badge loaded with CSS url()"
              />
            </div>
            <figcaption>
              CSS <code>url()</code>
            </figcaption>
          </figure>
        </div>
      </section>
    </main>
  )
}
