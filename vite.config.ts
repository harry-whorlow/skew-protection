import { defineConfig } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import netlify from '@netlify/vite-plugin-tanstack-start'
import { deployBadges } from './plugins/deploy-badges'
import { RELEASE } from './src/release'

// Vite evaluates this file once per environment (client, then server). Keep
// the timestamp in the environment so both builds bake the same value;
// otherwise the root layout's text differs and hydration fails (React #418).
process.env.BUILT_AT ??= new Date().toISOString()

// Netlify sets these during its builds. Baking DEPLOY_ID into the bundles
// gives every deploy new chunk hashes, even a rebuild of the same commit.
const build = {
  deployId: process.env.DEPLOY_ID ?? 'local',
  commit: (process.env.COMMIT_REF ?? 'local').slice(0, 7),
  builtAt: process.env.BUILT_AT,
}

export default defineConfig({
  define: {
    __BUILD__: JSON.stringify(build),
  },
  resolve: { tsconfigPaths: true },
  plugins: [
    deployBadges(build, RELEASE),
    tanstackStart(),
    netlify(),
    viteReact(),
  ],
})
