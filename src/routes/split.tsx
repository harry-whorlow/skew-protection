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
      <h2>Code-split route</h2>
      <p>
        This chunk was built for release <strong>{RELEASE}</strong> (deploy{' '}
        {__BUILD__.deployId}).
      </p>
    </main>
  )
}
