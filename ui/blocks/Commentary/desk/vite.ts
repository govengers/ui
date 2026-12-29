// The desk in the dev server: takes a commentary from the page, writes it into `.feedback/` of the project
// and has it written down. Only while developing (`apply: 'serve'`), only from its own pages. In vite.config.ts:
//
//   import { commentaryDesk } from './src/ui/blocks/Commentary/desk/vite'
//   plugins: [vue(), commentaryDesk()]
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import { writeDown } from './desk'
import { allowed, folderName, write } from './save'

const address = '__commentary/'
/** One file at most: an hour of speech has fifteen megabytes. */
const most = 100 * 1024 * 1024

/** As much of Vite as it needs: the piece does not depend on a version of it. */
interface Server { middlewares: { use(path: string, run: (request: IncomingMessage, response: ServerResponse, next: () => void) => void): unknown } }

export interface DeskOptions {
  /** The project, where `.feedback/` lies; where the dev server was started without it. */
  root?: string
}

export function commentaryDesk({ root = process.cwd() }: DeskOptions = {}) {
  let base = '/'
  return {
    name: 'commentary-desk',
    apply: 'serve' as const,
    configResolved: (config: { base: string }) => { base = config.base.startsWith('/') ? config.base : '/' },
    configureServer: (server: Server) => {
      server.middlewares.use(`${base}${address}`, (request, response) => {
        const answer = (status: number, body: unknown): void => {
          response.writeHead(status, { 'content-type': 'application/json' })
          response.end(JSON.stringify(body))
        }
        take(root, request).then((body) => answer(200, body), (failure: unknown) => answer(failure instanceof Refused ? failure.status : 500, failure instanceof Error ? failure.message : 'failed'))
      })
    },
    transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'commentary-desk', content: `${base}${address}` }, injectTo: 'head' as const }],
  }
}

class Refused extends Error {
  readonly status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

export async function take(root: string, request: Pick<IncomingMessage, 'method' | 'url' | 'headers'> & AsyncIterable<Uint8Array>, down = writeDown): Promise<unknown> {
  const { origin, host, 'x-commentary': own } = request.headers
  if (request.method !== 'POST') throw new Refused(405, 'POST only')
  // Another page in the same browser reaches this server, too.
  if (own !== '1' || (origin !== undefined && new URL(origin).host !== host)) throw new Refused(403, 'only from its own pages')
  const [id = '', name = ''] = (request.url ?? '').replace(/^\//, '').split('?')[0]!.split('/')
  if (name === 'done' && allowed(id, 'recording.json')) return { folder: `${folderName}/${id}`, ...(await down(root, join(root, folderName, id))) }
  if (!allowed(id, name)) throw new Refused(400, 'not a file of a commentary')
  const pieces: Uint8Array[] = []
  let size = 0
  for await (const piece of request) {
    if ((size += piece.length) > most) throw new Refused(413, 'too large')
    pieces.push(piece)
  }
  write(root, id, name, Buffer.concat(pieces))
  return {}
}
