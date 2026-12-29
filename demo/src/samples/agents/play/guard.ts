// The limits of an agent while one of its runs works: over one of them the run stops and asks whether it may go on.
import { request } from '../data/requests'
import type { Id, Moment, Run, State } from '../model'
import { limits, type Limit } from '../rules/limits'
import { turn } from '../rules/runs'
import { add, find, get, nextId } from '../rules/tables'
import { minute } from '../rules/time'
import { euros } from '../rules/words'

/** How long it has worked; the time in which it waited for somebody, or the fleet rested, does not count. */
function worked({ before, state, since, rested = 0 }: Run, at: Moment): number {
  const all = [...before, { state, from: since }]
  return all.reduce((sum, each, index) => (each.state === 'working' ? sum + (all[index + 1]?.from ?? at) - each.from : sum), -rested)
}
/** How far it is on the way to each limit, and the sentence for when it is over. */
const measured: Record<Limit, (state: State, run: Run, at: Moment, limit: number) => { value: number; over: string }> = {
  perRun: (_, { cost }, __, limit) => ({ value: cost, over: `It has cost ${euros(cost)}, its limit is ${euros(limit)}.` }),
  minutes: (_, run, at, limit) => ({ value: worked(run, at) / minute, over: `It has worked for more than ${limit} minutes, its limit.` }),
  sameStep(state, { id }, _, limit) {
    const counts = new Map<string, number>()
    for (const { run, kind, doing } of state.steps) if (run === id && kind !== 'message') counts.set(doing, (counts.get(doing) ?? 0) + 1)
    const [most, value] = [...counts].reduce((first, each) => (each[1] > first[1] ? each : first), ['', 0] as [string, number])
    return { value, over: `It has begun "${most}" ${value} times, its limit is ${limit}.` }
  },
}

export function guard(state: State, id: Id | null, at: Moment): State {
  const run = find(state, 'runs', id)
  if (run === undefined || run.state !== 'working' || run.limit !== undefined) return state
  const agent = get(state, 'agents', run.agent)
  for (const limit of limits) {
    const most = agent[limit]
    if (most === null) continue
    const { value, over } = measured[limit](state, run, at, most)
    if (value <= most) continue
    const done = run.plan.filter((step) => step.state === 'done').length
    const asked = add(state, 'requests', request({
      id: nextId(state, 'requests', 'A-'), run: run.id, askedAt: at, tool: null,
      short: `Over its limit: ${run.title}`, title: `Decide whether "${run.title}" goes on`,
      lead: over, rule: 'It stops when it goes over a limit.', did: `Did ${done} of the ${run.plan.length} steps of its plan. It was at: ${run.line}.`,
      body: {
        kind: 'question', limit, note: '',
        options: [
          { id: 'on', label: 'Go on this once', effect: 'It takes up its work where it was. The limit stays for the next run.' },
          { id: 'stop', label: 'Stop it here', effect: 'What it has done so far stays. You can still let it go on later.' },
        ],
      },
    }))
    return turn(asked, run.id, 'yours', 'Over its limit, waits for you', at, { progress: run.progress, limit: 'asked' })
  }
  return state
}
