// demo/dist as GitHub Pages serves it: `/ui/x` is x.html, a folder answers with its index.html after
// a redirect to its slash, everything else is 404.html with the status 404. `just site`.

import { existsSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'

const dist = join(import.meta.dir, '../../demo/dist')
const base = '/ui/'
/** What GitHub Pages says and Bun does not: a script of ours counts as a video there. */
const types: Readonly<Record<string, string>> = { '.md': 'text/markdown; charset=utf-8', '.ts': 'video/mp2t' }
const isFile = (path: string): boolean => existsSync(path) && statSync(path).isFile()

const server = Bun.serve({
  hostname: '127.0.0.1',
  port: Number(process.argv[2] ?? 4173),
  fetch(request) {
    const { pathname, search } = new URL(request.url)
    if (`${pathname}/` === base || pathname === '/') return Response.redirect(`${base}${search}`, 302)
    let wanted: string
    // "/100%" is no address: GitHub answers it with 400 before anybody looks for a file.
    try { wanted = decodeURIComponent(pathname.startsWith(base) ? pathname.slice(base.length) : 'nowhere') } catch { return new Response('no', { status: 400 }) }
    const path = join(dist, wanted)
    if (!path.startsWith(dist)) return new Response('no', { status: 400 })
    const found = [path, `${path}.html`, ...(pathname.endsWith('/') ? [join(path, 'index.html')] : [])].find(isFile)
    if (found) return new Response(Bun.file(found), { headers: types[extname(found)] ? { 'content-type': types[extname(found)]! } : {} })
    if (isFile(join(path, 'index.html'))) return Response.redirect(`${pathname}/${search}`, 301)
    return new Response(Bun.file(join(dist, '404.html')), { status: 404 })
  },
})
console.log(`http://127.0.0.1:${server.port}${base}`)
