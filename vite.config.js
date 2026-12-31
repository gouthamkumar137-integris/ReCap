import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const entry = (path) => fileURLToPath(new URL(path, import.meta.url));

// Builds the React extension pages. The content script has its own config so
// it is emitted as a standalone IIFE (content scripts cannot load ES modules).
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: entry('./popup.html'),
        dashboard: entry('./dashboard.html'),
      },
    },
  },
});
