// The world of Lathwork in a test, without a page: its first moment, reads and calls as a view asks them.
// And with a page: the moment somebody takes to read before the next press.
import { unread } from '../../../../ui/steady'
import { createClock } from '../../fake/clock'
import { createFakeEngine, type FakeEngine, type Showing } from '../../fake/engine'
import type { ErrorBody } from '../../api/runtime'
import type { Shown, Tables } from './model'
import { reads } from './server/reads'
import { world } from './world'

type Reads = typeof reads
export const moment = '2027-02-10T09:12'

let ahead = 0
const now = performance.now.bind(performance)
performance.now = () => now() + ahead
/** What stands there has been read: a press right after a change does nothing (ui/steady.ts). */
export const havingRead = (): void => { ahead += unread }

/** Presses something and holds back what it asks of the server, until `answer` lets it through: as it is, or as this state answers. All else goes on. */
export async function unanswered(engine: FakeEngine<Tables, Shown>, press: () => Promise<unknown>): Promise<(as?: Showing) => void> {
  const held: (() => void)[] = []
  const real = globalThis.setTimeout
  engine.show('slow')
  const { latency } = engine.context
  globalThis.setTimeout = ((run: () => void, after?: number, ...rest: unknown[]) => (after === latency ? held.push(run) : real(run, after, ...rest))) as typeof setTimeout
  try {
    await press()
  } finally {
    globalThis.setTimeout = real
    engine.show('normal')
  }
  return (as = 'normal') => {
    engine.show(as)
    for (const run of held) run()
  }
}

export interface Desk {
  engine: FakeEngine<Tables, Shown>
  read<Name extends keyof Reads>(name: Name, parameters?: Record<string, string>): ReturnType<Reads[Name]>
  /** Sends a call as somebody presses the button; what was refused comes back as its reason. */
  send(name: string, id: string | undefined, body?: object): Promise<{ undo?: string; refused?: Record<string, string> & { reason?: string } } & Record<string, unknown>>
  undo(token: string | undefined): Promise<void>
  issue(id: string): Shown['issues']
}

export function openDesk(): Desk {
  const clock = createClock(() => new Date(moment).getTime())
  clock.pause()
  const engine = createFakeEngine<Tables, Shown>(world, { clock, latency: 0 })
  const send: Desk['send'] = async (name, id, body) => {
    const answer = await engine.fetch(`/api/v1/calls/${name}${id === undefined ? '' : `?id=${encodeURIComponent(id)}`}`, { method: 'POST', ...(body === undefined ? {} : { body: JSON.stringify(body) }) })
    const result = answer.status === 204 ? {} : await answer.json() as Record<string, unknown>
    return answer.ok ? result : { refused: { status: String(answer.status), ...(result as unknown as ErrorBody).fields } }
  }
  return {
    engine, send,
    read: (name, parameters = {}) => reads[name](engine.context, parameters as never) as never,
    undo: async (token) => { if ((await send('undo', undefined, { undo: token })).refused) throw new Error(`nothing to undo for ${token}`) },
    issue: (id) => engine.context.shown('issues', id),
  }
}
