import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
export default defineConfig({
  base: './',
  resolve: { alias: { $lib: fileURLToPath(new URL('./src/lib', import.meta.url)) } },
  define: {
    __BUILD__: JSON.stringify(Number(process.env.BUILD_NUMBER ?? 0)),
    __REPO__: JSON.stringify(process.env.GITHUB_REPOSITORY ?? '')
  },
  worker: { format: 'es' },
  build: { assetsInlineLimit: 1e8, cssCodeSplit: false, chunkSizeWarningLimit: 20000, modulePreload: false }
});
