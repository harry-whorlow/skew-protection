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

## Running the demo

1. Open the deployed site in a tab and leave it open (release N).
2. Run `npm run bump`. It changes `src/release.ts`, commits and pushes, and
   Netlify deploys release N+1.
   - To redeploy without a commit, use a Netlify build hook
     (`curl -X POST -d {} https://api.netlify.com/build_hooks/<id>`) or
     "Trigger deploy" in the UI. `DEPLOY_ID` is baked into the bundles, so
     every deploy gets new chunk hashes anyway.
3. In the old tab, without reloading:
   - **Call server function**: with skew protection it reports server release N.
     Without it, the row shows ⚠️ SKEW with release N+1.
   - **Code-split route**: with skew protection the old `split-*.js` chunk still
     loads. Without it the request returns 404 and navigation fails.
4. Hard-reload to move the tab to release N+1.

To compare, turn skew protection off in Netlify (or deploy with the
`main`-branch TanStack packages) and repeat.

## Local check

```sh
NETLIFY_SKEW_PROTECTION_TOKEN=fake DEPLOY_ID=test npm run build
ls .netlify/v1/skew-protection.json   # Netlify's routing config
grep -rl 'dpl=fake' dist/client       # asset URLs carry the dpl query
```
