import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const host = loadEnv(mode, process.cwd(), 'BRIDGE_').BRIDGE_PREVIEW_HOST
  const allowedHosts = host ? [host] : []
  return {
    base: './',
    optimizeDeps: { entries: ['index.html', 'cinematic/stage.html'], include: ['three'] },
    server: { allowedHosts },
    preview: { allowedHosts },
    build: { chunkSizeWarningLimit: 1000 },
  }
})
