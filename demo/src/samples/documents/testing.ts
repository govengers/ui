// The archive in a test, without a page: its first moment, its reads, and calls as a view sends them.
import type { ErrorBody } from '../../api/runtime'
import { createClock } from '../../fake/clock'
import { createFakeEngine, type FakeEngine } from '../../fake/engine'
import type { Tables } from './model/types'
import { archive } from './world'
import { reads } from './world/reads'
import type { Shown, ShownDocument } from './world/shown'

export const moment = '2027-01-12T09:10'
type Reads = typeof reads
export type Answered = { undo?: string; refused?: Record<string, string> } & Record<string, unknown>

export interface OpenArchive {
  engine: FakeEngine<Tables, Shown>
  read<Name extends keyof Reads>(name: Name, parameters?: Record<string, string>): ReturnType<Reads[Name]>
  /** What was refused comes back as its reason and what it is about. */
  send(name: string, id: string | undefined, body?: object): Promise<Answered>
  undo(answer: Answered): Promise<void>
  document(id: string): ShownDocument
  /** The clock moves on, and what was planned happens. */
  wait(milliseconds: number): void
}

export function openArchive(): OpenArchive {
  const clock = createClock(() => new Date(moment).getTime())
  clock.pause()
  const engine = createFakeEngine<Tables, Shown>(archive, { clock, latency: 0 })
  const send: OpenArchive['send'] = async (name, id, body) => {
    const answer = await engine.fetch(`/api/v1/calls/${name}${id === undefined ? '' : `?id=${encodeURIComponent(id)}`}`, { method: 'POST', ...(body === undefined ? {} : { body: JSON.stringify(body) }) })
    const result = answer.status === 204 ? {} : await answer.json() as Record<string, unknown>
    return answer.ok ? result : { refused: { status: String(answer.status), ...(result as unknown as ErrorBody).fields } }
  }
  return {
    engine, send,
    read: (name, parameters = {}) => reads[name](engine.context, parameters as never) as never,
    undo: async ({ undo }) => { if ((await send('undo', undefined, { undo })).refused) throw new Error(`nothing to undo for ${undo}`) },
    document: (id) => engine.context.shown('documents', id),
    wait: (milliseconds) => clock.set(clock.now() + milliseconds),
  }
}
