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

/**
 * What many pages share goes together (D205): one file per piece was 156 requests for the start page and 473 for the list of
 * components. From the bottom up: what runs while a file loads is at the bottom, so that files which import each other in a
 * circle still start. `minShareCount` counts pages and examples. After a change open the site: a wrong order is a white page.
 */
const chunks = [
  { name: 'vendor', test: /node_modules|export-helper|preload-helper|rolldown.runtime/, priority: 9 },
  { name: 'modules', test: /\/ui\/[a-zA-Z-]+\.ts/, priority: 8, minShareCount: 3 },
  { name: 'pieces', test: /\/ui\/.*\.(vue|ts|css)/, priority: 7, minShareCount: 40 },
  { name: 'more', test: /\/ui\/.*\.(vue|ts|css)/, priority: 6, minShareCount: 6, maxSize: 60_000 },
]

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
  build: {
    outDir: 'dist', emptyOutDir: true, cssTarget: ['chrome123', 'edge123', 'firefox125', 'safari17.5', 'ios17.5'],
    rolldownOptions: { output: { codeSplitting: { groups: chunks } } },
  },
})
