import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const contentScriptEntry = fileURLToPath(
  new URL('./src/content/index.js', import.meta.url),
);

// Runs after the page build. It must not empty dist/, because the popup,
// dashboard and public/ assets (including manifest.json) are already there.
export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    lib: {
      entry: contentScriptEntry,
      name: 'ReCapContent',
      formats: ['iife'],
      fileName: () => 'content-script.js',
    },
  },
});
