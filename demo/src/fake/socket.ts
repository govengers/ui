// The fake engine's socket side: one ServerSocket per LiveConnection, whose frames are answered
// after the engine's latency, and the publishing. After a change every subscription re-runs its
// read once, and only a changed answer is pushed: a diff for a list, a replacement for an object.

import type { ListChange, ListResponse, PresenceItem, PushFrame, RequestFrame, ResponseFrame, WebSocketLike } from '../api/runtime'
import type { Answer, Server } from './engine'
import { Refusal, asRefusal, notFound, type Row } from './query'

interface Subscription {
  id: string
  target: string
  /** The parameters every re-run reads with: a filterId is resolved to its document once, as the real engine does. */
  parameters: Record<string, string>
  list: boolean
  sequence: number
  /** The payload last pushed, which the next re-run is diffed against: a list's answer, of anything else its text, for a read may answer with a table itself, which changes where it is. */
  last: unknown
}

export interface Sockets {
  WebSocket: new (url: string) => WebSocketLike
  /** Something changed: one publish follows, so changes in one task push together. */
  changed(): void
  /** Closes every socket as a lost network does (1006). */
  drop(): void
}

export function createSockets(server: Server): Sockets {
  const sockets = new Set<ServerSocket>()
  let publishScheduled = false
  let lastID = 0

  class ServerSocket implements WebSocketLike {
    readyState = 0
    onopen: ((event: unknown) => void) | null = null
    onmessage: ((event: { data: unknown }) => void) | null = null
    onclose: ((event: { code: number; reason: string }) => void) | null = null
    onerror: ((event: unknown) => void) | null = null
    readonly id = `socket-${++lastID}`
    readonly subscriptions = new Map<string, Subscription>()
    readonly records = new Set<string>()

    readonly url: string

    // Not a parameter property: projects from Vite's templates refuse them (erasableSyntaxOnly).
    constructor(url: string) {
      this.url = url
      sockets.add(this)
      setTimeout(() => {
        if (this.readyState !== 0) return
        if (server.showing === 'offline') return this.close(1006, 'network lost')
        this.readyState = 1
        this.onopen?.({})
      }, server.latency)
    }

    send(data: string): void {
      const frame = JSON.parse(data) as RequestFrame
      const { age } = server
      setTimeout(() => {
        // The world it was sent to is gone: nothing of it is changed in the one that began since.
        if (frame.op === 'call' && age !== server.age) this.refuse(frame.id, new Refusal('not_found'))
        else this.handle(frame)
      }, frame.op === 'ping' ? 0 : server.latency)
    }

    /** Ends the socket: its subscriptions end and its presences leave, as on the server. */
    close(code = 1000, reason = ''): void {
      if (this.readyState === 3) return
      this.readyState = 3
      sockets.delete(this)
      this.subscriptions.clear()
      for (const record of this.records) server.presences.get(record)?.delete(this.id)
      if (this.records.size > 0) changed()
      setTimeout(() => this.onclose?.({ code, reason }), 0)
    }

    emit(frame: ResponseFrame | PushFrame): void {
      if (this.readyState === 1) this.onmessage?.({ data: JSON.stringify(frame) })
    }

    private answer(id: string, answer: Answer): void {
      const frame: ResponseFrame = { id, ok: true, status: answer.status }
      if (answer.payload !== undefined) frame.payload = answer.payload
      this.emit(frame)
    }

    private refuse(id: string, { status, body }: Refusal): void {
      this.emit({ id, ok: false, status, error: body })
    }

    private handle(frame: RequestFrame): void {
      if (this.readyState !== 1) return
      const parameters = frame.params ?? {}
      const target = frame.target ?? ''
      try {
        switch (frame.op) {
          case 'ping':
            this.answer(frame.id, { status: 200 })
            break
          case 'query':
            if (server.showing === 'loading') return
            this.answer(frame.id, { status: 200, payload: server.read(target, parameters) })
            break
          case 'subscribe':
            if (server.showing === 'loading') return
            this.subscribe(frame.id, target, parameters)
            break
          case 'unsubscribe':
            if (!this.subscriptions.delete(target)) notFound()
            this.answer(frame.id, { status: 200 })
            break
          case 'call':
            this.answer(frame.id, server.call(target, parameters, frame.body, frame.idempotencyKey))
            break
          case 'join':
          case 'leave': {
            const record = server.recordOf(target, parameters['key'])
            const present = server.presences.get(record) ?? new Map<string, PresenceItem>()
            server.presences.set(record, present)
            if (frame.op === 'join') {
              present.set(this.id, { id: this.id, display: server.display(), state: frame.body ?? null })
              this.records.add(record)
            } else {
              present.delete(this.id)
              this.records.delete(record)
            }
            changed()
            this.answer(frame.id, { status: 200 })
            break
          }
          default:
            throw new Refusal('invalid_request', { op: 'is not an operation of the fake socket' })
        }
      } catch (error) {
        this.refuse(frame.id, asRefusal(error))
      }
    }

    /** Answers the subscription id (and the filterId an inline filter was stored as, D13), then the first push. */
    private subscribe(id: string, target: string, parameters: Record<string, string>): void {
      const payload = server.read(target, parameters)
      const table = server.filterable(target)
      let rerun = parameters
      let filterId: string | undefined
      if (table !== undefined && parameters['filterId'] !== undefined) {
        rerun = { ...parameters, filter: JSON.stringify(server.filterOf(table, parameters)) }
        delete rerun['filterId']
      } else if (table !== undefined && parameters['filter'] !== undefined) {
        filterId = server.saveFilter({ resource: table, filter: JSON.parse(parameters['filter']) }).id
      }
      const subscription: Subscription = { id: `sub-${++lastID}`, target, parameters: rerun, list: server.world.live[target]?.list ?? false, sequence: 1, last: undefined }
      subscription.last = subscription.list ? payload : JSON.stringify(payload)
      this.subscriptions.set(subscription.id, subscription)
      const response: ResponseFrame = { id, ok: true, status: 200, subscription: subscription.id }
      if (filterId !== undefined) response.filterId = filterId
      this.emit(response)
      this.emit({ sub: subscription.id, seq: 1, kind: subscription.list ? 'snapshot' : 'replace', payload })
    }
  }

  function changed(): void {
    if (publishScheduled) return
    publishScheduled = true
    setTimeout(publish, 0)
  }

  function publish(): void {
    publishScheduled = false
    for (const socket of sockets) {
      for (const subscription of [...socket.subscriptions.values()]) {
        const push = rerun(subscription)
        if (push === undefined) continue
        if (push.kind === 'error') socket.subscriptions.delete(subscription.id)
        socket.emit(push)
      }
    }
  }

  /** ponytail: re-runs every subscription on every change; index by table if a world ever has hundreds. */
  function rerun(subscription: Subscription): PushFrame | undefined {
    let payload: unknown
    try {
      payload = server.read(subscription.target, subscription.parameters)
    } catch (error) {
      // A refusal ends the subscription with an error push (a deleted item, a revoked read).
      return { sub: subscription.id, seq: ++subscription.sequence, kind: 'error', payload: asRefusal(error).body }
    }
    const change = subscription.list
      ? diffLists(subscription.last as ListResponse<Row>, payload as ListResponse<Row>)
      : JSON.stringify(payload) === subscription.last ? undefined : payload
    if (change === undefined) return undefined
    subscription.last = subscription.list ? payload : JSON.stringify(payload)
    return { sub: subscription.id, seq: ++subscription.sequence, kind: subscription.list ? 'diff' : 'replace', payload: change }
  }

  return {
    WebSocket: ServerSocket,
    changed,
    drop: () => {
      for (const socket of [...sockets]) socket.close(1006, 'network lost')
    },
  }
}

/** The changes from one list answer to the next (the wire's diff); undefined when nothing changed. */
function diffLists(before: ListResponse<Row>, after: ListResponse<Row>): ListChange<Row> | undefined {
  const previous = new Map(before.items.map((item) => [item.id, JSON.stringify(item)]))
  const ids = new Set(after.items.map((item) => item.id))
  const change: ListChange<Row> = {
    upserts: after.items.filter((item) => previous.get(item.id) !== JSON.stringify(item)),
    removes: before.items.map((item) => item.id).filter((id) => !ids.has(id)),
  }
  const order = after.items.map((item) => item.id)
  if (order.join('\n') !== before.items.map((item) => item.id).join('\n')) change.order = order
  if (after.total !== before.total) change.total = after.total
  const unchanged = change.upserts.length === 0 && change.removes.length === 0 && change.order === undefined && change.total === undefined
  return unchanged ? undefined : change
}
