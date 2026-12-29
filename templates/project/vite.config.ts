// Vite for a govengers app.
// `@` is src (D5). The dev server proxies the Go backend so the browser sees one origin: the
// session cookie, the auth redirects and the livewire socket's Origin check all work as in
// production. Keep changeOrigin off: the backend then sees Host = the Vite origin, which the
// socket's same-origin check compares Origin with.
import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { commentaryDesk } from './scripts/commentary/vite.ts'

const backend = process.env['BACKEND_URL'] ?? 'http://localhost:8080'

export default defineConfig({
  // The desk takes what somebody speaks into the application into `.feedback/`. Only in the dev server.
  plugins: [vue(), commentaryDesk()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // The first browsers that know light-dark(), which every colour token is made of (ui/tokens.css), and the popover every
  // panel is; the ones the pieces are made for. For older ones the
  // build would write a stand-in that is settled once, on <html>: a part with a color-scheme of its own (a toast on a
  // black board, a sheet of paper at night) would get dark words on a dark ground, and only in production.
  build: { cssTarget: ['chrome123', 'edge123', 'firefox125', 'safari17.5', 'ios17.5'] },
  server: {
    proxy: {
      // Regex keys ("^/api/"): a plain '/api' is a prefix match and would proxy SPA routes such as /api-keys.
      // REST and the livewire socket (/api/v1/socket): ws upgrades the socket.
      '^/api/': { target: backend, ws: true },
      // govengers/auth: password, TOTP, OIDC and GitHub redirects, dev login, impersonation, /auth/me.
      // OIDC and GitHub: set the provider's ExternalURL to this dev server's origin so the callback comes back here.
      '^/auth/': { target: backend },
      // The version of the server, which UpdateHint compares with the one that is open.
      '^/version$': { target: backend },
    },
  },
})
