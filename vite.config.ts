import { svelte } from '@sveltejs/vite-plugin-svelte';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const page = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// Three static pages: the calculator, base and bonus explained, and the methodology. Relative asset paths, so the build works
// from any folder. Nothing is fetched from another origin: fonts are bundled from node_modules.
export default defineConfig({
  base: './',
  plugins: [svelte()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        main: page('./index.html'),
        baseAndBonus: page('./base-and-bonus/index.html'),
        methodology: page('./methodology/index.html'),
      },
    },
  },
  worker: {
    format: 'es',
  },
  preview: {
    port: 4317,
    strictPort: true,
  },
});
