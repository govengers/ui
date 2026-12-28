import { copyFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'
import { pieces } from '../scripts/pieces/plugin'
import { catalog } from './plugins/catalog'
import { guidesPlugin } from './plugins/guides'
import { head } from './plugins/head'

const root = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '')

/** GitHub Pages serves 404.html for unknown paths: a copy of index.html lets the router render deep links. */
const spaFallback: Plugin = {
  name: 'spa-fallback',
  closeBundle() {
    const dist = fileURLToPath(new URL('./dist/', import.meta.url))
    copyFileSync(dist + 'index.html', dist + '404.html')
  },
}

// The demonstrator (D14). `@` is demo/src so blocks resolve `@/api/*` here exactly as in a target.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: process.env['DEMO_BASE'] ?? '/',
  plugins: [pieces(root), vue(), catalog(root), guidesPlugin(root), head(root), spaFallback],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: { fs: { allow: [root] } },
  // Without it the build takes light-dark() apart for older browsers, at the root: see templates/project/vite.config.ts.
  build: { outDir: 'dist', emptyOutDir: true, cssTarget: ['chrome123', 'edge123', 'firefox125', 'safari17.5', 'ios17.5'] },
})
