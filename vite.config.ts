import { defineConfig } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import netlify from '@netlify/vite-plugin-tanstack-start'

// Netlify sets these during its builds. Baking DEPLOY_ID into the bundles
// gives every deploy new chunk hashes, even a rebuild of the same commit.
const build = {
  deployId: process.env.DEPLOY_ID ?? 'local',
  commit: (process.env.COMMIT_REF ?? 'local').slice(0, 7),
  builtAt: new Date().toISOString(),
}

export default defineConfig({
  define: {
    __BUILD__: JSON.stringify(build),
  },
  resolve: { tsconfigPaths: true },
  plugins: [tanstackStart(), netlify(), viteReact()],
})
