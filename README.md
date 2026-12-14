# start-skew-demo

A TanStack Start (React) app for testing Netlify skew protection live, using
TanStack packages built from a local `tanstack/router` checkout.

## How the local packages get to Netlify

Netlify builds from git and cannot see `~/tanstack/router`, so
`npm run pack-local` does four things:

1. builds `@tanstack/react-start` and `@tanstack/react-router`, plus their
   workspace deps, with Nx in the router checkout
2. runs `pnpm pack` on each package into `vendor/`, using a content-hashed file name
3. points `dependencies` and `overrides` in `package.json` at those tarballs
4. runs `npm install` to refresh `package-lock.json`

Commit `vendor/`, `package.json` and `package-lock.json` after each run.

```sh
npm run pack-local                       # default checkout: ~/tanstack/router
npm run pack-local -- --router-dir /path/to/router
npm run pack-local -- --skip-build       # packages already built
```

## Netlify setup (one time)

1. Push this repo to GitHub.
2. In Netlify, choose "Add new project", then "Import from Git", then pick the
   repo. `netlify.toml` already sets the build command and publish dir.
3. Make sure skew protection is enabled for the project. During builds Netlify
   then sets `NETLIFY_SKEW_PROTECTION_TOKEN`, which `@netlify/vite-plugin`
   reads.
4. A successful deploy log shows `✓ Enabled skew protection`.
5. To deploy from the app, create a build hook (Project configuration →
   Build & deploy → Build hooks). Then add two environment variables, scoped
   to Functions:
   - `NETLIFY_BUILD_HOOK`: the hook URL. Treat it as a secret, since anyone
     who has it can start builds.
   - `DEPLOY_PASSWORD`: the password the deploy button asks for. Use a long
     random one: wrong guesses are only slowed down, not limited.

   Both are read only on the server and never committed.

## Running the demo

1. Open the deployed site in a tab and leave it open (deploy A).
2. On the home page, enter the deploy password and click **Deploy new
   release**. This calls the build hook, and Netlify rebuilds the same commit
   as deploy B, with a new deploy ID, new chunk hashes and a new banner
   colour.
   - Or run `npm run bump`. It changes `src/release.ts`, commits and pushes,
     and Netlify deploys release N+1.
   - Or use "Trigger deploy" in the Netlify UI. `DEPLOY_ID` is baked into
     the bundles, so every deploy gets new chunk hashes, even a rebuild of
     the same commit.
3. Once the new deploy is live (open the site in a new tab: the banner
   colour changes), go back to the old tab and, without reloading:
   - **Call server function**: with skew protection it reports deploy A and
     ✅ same deploy. Without it, the row shows ⚠️ SKEW with deploy B.
   - **Code-split route**: with skew protection the old `split-*.js` chunk still
     loads. Without it the request returns 404 and navigation fails.
4. Hard-reload to move the tab to deploy B.

To compare, turn skew protection off in Netlify (or deploy with the
`main`-branch TanStack packages) and repeat.

## Local check

```sh
NETLIFY_SKEW_PROTECTION_TOKEN=fake DEPLOY_ID=test npm run build
ls .netlify/v1/skew-protection.json   # Netlify's routing config
grep -rl 'dpl=fake' dist/client       # asset URLs carry the dpl query
```
