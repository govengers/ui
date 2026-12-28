// The fake engine's REST side: a `fetch` whose routes come from the world's descriptors, so it takes
// the same reads and calls the socket does, plus what only REST has: uploads, exports, stored filters.

import type { FilterItem } from '../api/runtime'
import { wait } from './clock'
import type { Server } from './engine'
import { Refusal, asRefusal, notFound, type Row } from './query'

interface Route {
  method: string
  path: string
  run(parameters: Record<string, string>, request: RequestInit, headers: Headers): Response | Promise<Response>
}

/** The demo's baseURL ends in this path; a REST route is matched on what follows it. */
const basePath = '/api/v1'

export function createFetch(server: Server): typeof fetch {
  const { live, calls, uploads, downloads } = server.world
  const named = (resource: string | undefined): FilterItem[] =>
    [...server.filters.values()].filter((stored) => stored.name !== undefined && (resource === undefined || stored.resource === resource))
  const routes: Route[] = [
    ...Object.values(live).map((target): Route => ({
      method: 'GET', path: target.path,
      run: (parameters) => (server.showing === 'loading' ? new Promise<Response>(() => undefined) : json(200, server.read(target.target, parameters))),
    })),
    ...Object.values(calls).map((mutation): Route => ({
      method: mutation.method, path: mutation.path,
      run: (parameters, request, headers) => {
        const answer = server.call(mutation.name, parameters, bodyOf(request), headers.get('Idempotency-Key') ?? undefined)
        return json(answer.status, answer.payload)
      },
    })),
    ...Object.values(uploads).map((upload): Route => ({
      method: 'POST', path: upload.path,
      run: async (parameters, request, headers) => {
        const answer = await server.receive(upload.name, parameters, request.body, headers.get('Content-Type'))
        return json(answer.status, answer.payload)
      },
    })),
    ...Object.values(downloads).map((target): Route => ({ method: 'GET', path: target.path, run: (parameters) => csv(target.target, parameters) })),
    { method: 'POST', path: '/filters', run: (_, request) => json(201, server.saveFilter(bodyOf(request))) },
    {
      method: 'GET', path: '/filters', run: (parameters) => {
        const items = named(parameters['resource'])
        return json(200, { limit: items.length, offset: 0, total: items.length, items })
      },
    },
    { method: 'DELETE', path: '/filters/{id}', run: (parameters) => (server.filters.delete(parameters['id'] ?? '') ? json(204, undefined) : notFound()) },
  ]
  // Literal paths before paths with placeholders.
  routes.sort((left, right) => left.path.split('{').length - right.path.split('{').length)

  /** An export (D35): every row under the filter and sort. */
  function csv(table: string, parameters: Record<string, string>): Response {
    if (parameters['format'] !== undefined && parameters['format'] !== 'csv') throw new Refusal('invalid_request', { format: 'must be csv' })
    const { columns, rows } = server.exported(table, parameters)
    const cell = (value: unknown): string => {
      const text = Array.isArray(value) ? value.join(' ') : String(value ?? '')
      return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
    }
    const lines = [columns.join(','), ...rows.map((row) => columns.map((column) => cell((row as Row & Record<string, unknown>)[column])).join(','))]
    return new Response(`${lines.join('\n')}\n`, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${table}.csv"` } })
  }

  async function fakeFetch(input: string | URL | Request, init: RequestInit = {}): Promise<Response> {
    const url = new URL(input instanceof Request ? input.url : String(input), 'http://fake')
    const method = (init.method ?? 'GET').toUpperCase()
    const base = url.pathname.indexOf(basePath)
    const path = base < 0 ? url.pathname : url.pathname.slice(base + basePath.length)
    await wait(server.latency)
    init.signal?.throwIfAborted() // an aborted request rejects with its reason, as fetch does
    if (server.showing === 'offline') throw new TypeError('Failed to fetch')
    try {
      for (const route of routes) {
        const pathParameters = route.method === method ? matchPath(route.path, path) : undefined
        if (pathParameters === undefined) continue
        return await route.run({ ...Object.fromEntries(url.searchParams), ...pathParameters }, init, new Headers(init.headers))
      }
      return notFound()
    } catch (error) {
      const refusal = asRefusal(error)
      return json(refusal.status, refusal.body)
    }
  }
  return fakeFetch as typeof fetch
}

function json(status: number, payload: unknown): Response {
  if (payload === undefined) return new Response(null, { status })
  return new Response(JSON.stringify(payload), { status, headers: { 'Content-Type': 'application/json' } })
}

function bodyOf(request: RequestInit): unknown {
  if (typeof request.body !== 'string') return undefined
  try {
    return JSON.parse(request.body)
  } catch {
    throw new Refusal('invalid_request', { body: 'is not valid JSON' })
  }
}

function matchPath(pattern: string, path: string): Record<string, string> | undefined {
  const expected = pattern.split('/')
  const actual = path.split('/')
  if (expected.length !== actual.length) return undefined
  const parameters: Record<string, string> = {}
  for (const [index, part] of expected.entries()) {
    const value = actual[index] ?? ''
    if (part.startsWith('{')) parameters[part.slice(1, -1)] = decodeURIComponent(value)
    else if (part !== value) return undefined
  }
  return parameters
}
