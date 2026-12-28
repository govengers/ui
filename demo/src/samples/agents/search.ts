// The search over everything, behind Ctrl or Cmd K. It reads the state directly; a group appears with
// the view its results lead to, requests and today's runs lead to the Desk.
import type { RouteLocationRaw } from 'vue-router'
import type { PaletteGroup, PaletteResult } from '../../../../ui/blocks/CommandPalette/palette'
import type { State } from './model'
import { isPending, wordsOf } from './rules/desk'
import { nameOf } from './rules/runs'
import { get } from './rules/tables'
import { linkTo } from './routes'

const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const holds = (text: string, ...in_: string[]): boolean => plain(text).split(/\s+/).every((word) => plain(in_.join(' ')).includes(word))
const most = 6

interface Kind { key: string; to: (id: string) => RouteLocationRaw | undefined; find: (state: State, text: string, when: (at: number) => string) => PaletteResult[] }
/** `T-1:manual`: what is opened, beside which conversation. */
const beside = (id: string): RouteLocationRaw | undefined => { const [thread = '', open = ''] = id.split(':'); return linkTo('chat.thread', { id: thread }, { open }) }
const kinds: readonly Kind[] = [
  {
    key: 'requests', to: (id) => linkTo('desk', {}, { item: id }),
    find: (state, text) => state.requests.filter(isPending).map((request) => ({ request, title: wordsOf(request, request.title), agent: nameOf(state, state.runs.find((run) => run.id === request.run)!.agent) }))
      .filter(({ request, title, agent }) => holds(text, title, request.lead, request.id, agent)).map(({ request, title, agent }) => ({ id: request.id, label: title, hint: agent })),
  },
  {
    key: 'runs', to: (id) => linkTo('runs.detail', { id }) ?? linkTo('desk', {}, { item: id }),
    find: (state, text, when) => [...state.runs].reverse().filter((run) => holds(text, run.title, run.line, run.id, nameOf(state, run.agent))).map((run) => ({ id: run.id, label: run.title, hint: `${nameOf(state, run.agent)}, ${when(run.startedAt)}` })),
  },
  { key: 'agents', to: (id) => linkTo('agents.detail', { id }), find: (state, text) => state.agents.filter((agent) => holds(text, agent.name, agent.job)).map((agent) => ({ id: agent.id, label: agent.name, hint: agent.job.replace(/^You /, '') })) },
  { key: 'threads', to: (id) => linkTo('chat.thread', { id }), find: (state, text) => state.threads.filter((thread) => holds(text, thread.title, nameOf(state, thread.agent))).map((thread) => ({ id: thread.id, label: thread.title, hint: nameOf(state, thread.agent) })) },
  { key: 'documents', to: beside, find: (state, text) => state.docs.filter((doc) => holds(text, doc.title, doc.versions.at(-1)!.markdown)).map((doc) => ({ id: `${doc.thread}:${doc.id}`, label: doc.title, hint: get(state, 'threads', doc.thread).title })) },
  {
    // A source is read beside a conversation with somebody who reads it, too.
    key: 'sources', to: beside,
    find: (state, text) => state.sources.filter((source) => holds(text, source.name, source.place, source.text)).flatMap((source) => {
      const thread = state.threads.filter((each) => get(state, 'agents', each.agent).reads.includes(source.id)).at(0)
      return thread === undefined ? [] : [{ id: `${thread.id}:${source.id}`, label: source.name, hint: source.place }]
    }),
  },
  {
    // `C-refunds:412` is a case of a set, a name without a number the set itself.
    key: 'tests', to: (id) => { const [set = '', n] = id.split(':'); return linkTo('tests.detail', { id: set }, n === undefined ? {} : { case: n }) },
    find: (state, text) => [
      ...state.sets.filter((set) => holds(text, set.name, nameOf(state, set.agent))).map((set) => ({ id: set.id, label: set.name, hint: nameOf(state, set.agent) })),
      ...state.cases.filter((each) => holds(text, each.title, each.story, `#${each.n}`)).map((each) => ({ id: `${each.set}:${each.n}`, label: each.title, hint: `${get(state, 'sets', each.set).name}, ${each.n}` })),
    ],
  },
]

export function searchGroups(state: () => State, label: (key: string) => string, when: (at: number) => string): PaletteGroup[] {
  return kinds.filter(({ to }) => to('x') !== undefined).map(({ key, find }) => ({ key, label: label(key), search: (_connection, text) => Promise.resolve(find(state(), text, when).slice(0, most)) }))
}
export const resultLink = (group: string, id: string): RouteLocationRaw | undefined => kinds.find(({ key }) => key === group)?.to(id)
