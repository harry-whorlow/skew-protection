import { createFileRoute } from '@tanstack/react-router'
import { RELEASE } from '~/release'

// Code-split: this component lives in its own hashed chunk. After a new deploy
// an old tab still requests the old chunk name. Without skew protection that
// file is gone and navigation fails.
export const Route = createFileRoute('/split')({
  component: Split,
})

function Split() {
  return (
    <main>
      <h1>Code-split route</h1>
      <p className="lede">
        This page's code lives in its own hashed chunk, loaded on navigation.
      </p>
      <section className="card">
        <div className="note note-ok" style={{ margin: 0 }}>
          <p>
            <strong>This chunk loaded.</strong> It was built for release{' '}
            {RELEASE}, deploy <code>{__BUILD__.deployId}</code>.
          </p>
          <small>
            In an old tab after a new deploy, seeing this means the old chunk
            was still served. Without skew protection, navigation here fails.
          </small>
        </div>
      </section>
    </main>
  )
}
