// The search over everything, behind Ctrl or Cmd K. It reads the state directly; a group appears with
// the view its results lead to, requests and today's runs lead to the Desk.
import type { RouteLocationRaw } from 'vue-router'
import type { IconName } from '../../../../ui/Icon/icons'
import { closeness, type PaletteAnswer, type PaletteGroup, type PaletteResult } from '../../../../ui/blocks/CommandPalette/palette'
import type { Id, Request, State } from './model'
import { isPending, wordsOf } from './rules/desk'
import { nameOf } from './rules/runs'
import { get } from './rules/tables'
import { jobOf } from './rules/words'
import { linkTo } from './routes'

const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const holds = (text: string, ...in_: string[]): boolean => plain(text).split(/\s+/).every((word) => plain(in_.join(' ')).includes(word))
/** So many of a kind; the runs stand last and all of them can be gone through, because no page lists them. */
const most = 8
const mostRuns = 50

interface Kind { key: string; icon: IconName; to: (id: string) => RouteLocationRaw | undefined; find: (state: State, text: string, when: (at: number) => string) => PaletteResult[] }
/** `T-1:manual`: what is opened, beside which conversation. */
const beside = (id: string): RouteLocationRaw | undefined => { const [thread = '', open = ''] = id.split(':'); return linkTo('chat.thread', { id: thread }, { open }) }
/** The bookings a request is about, each as a line. Whoever has a guest on the phone has a number or a name, before the refund is approved and after it. */
const bookingsOf = ({ body }: Request): string[] => (body.kind === 'payments' ? body.lines.map((line) => `${line.id} ${line.guest}`) : [])
/** The words may be spread over what stands around it and one of these. */
const oneOf = (lines: readonly string[], text: string, ...around: string[]): string[] => (holds(text, ...around) ? [] : lines.filter((line) => holds(text, ...around, line)))
/** First what waits for somebody and who there is, at the end what they did: whoever types a name wants the one who has it. */
const kinds: readonly Kind[] = [
  {
    key: 'requests', icon: 'inbox', to: (id) => linkTo('desk', {}, { item: id }),
    find: (state, text) => state.requests.filter(isPending).map((request) => ({ request, title: wordsOf(request, request.title), agent: nameOf(state, get(state, 'runs', request.run).agent) }))
      .flatMap(({ request, title, agent }) => {
        const around = [title, request.lead, request.id, agent]
        const also = oneOf(bookingsOf(request), text, ...around)
        return also.length > 0 || holds(text, ...around) ? [{ id: request.id, label: title, hint: agent, also: [...also, ...said(request.lead)] }] : []
      }),
  },
  { key: 'agents', icon: 'bot', to: (id) => linkTo('agents.detail', { id }), find: (state, text) => state.agents.filter((agent) => holds(text, agent.name, agent.job)).map((agent) => ({ id: agent.id, label: agent.name, icon: agent.icon, hint: jobOf(agent.job).replace(/\.$/, '') })) },
  { key: 'threads', icon: 'message-square', to: (id) => linkTo('chat.thread', { id }), find: (state, text) => state.threads.filter((thread) => holds(text, thread.title, nameOf(state, thread.agent))).map((thread) => ({ id: thread.id, label: thread.title, hint: nameOf(state, thread.agent) })) },
  { key: 'documents', icon: 'file-text', to: beside, find: (state, text) => state.docs.filter((doc) => holds(text, doc.title, doc.versions.at(-1)!.markdown)).map((doc) => ({ id: `${doc.thread}:${doc.id}`, label: doc.title, hint: get(state, 'threads', doc.thread).title, also: said(doc.versions.at(-1)!.markdown) })) },
  {
    // A source is read beside a conversation with somebody who reads it, too.
    key: 'sources', icon: 'book', to: beside,
    find: (state, text) => state.sources.filter((source) => holds(text, source.name, source.place, source.text)).flatMap((source) => {
      const thread = state.threads.filter((each) => get(state, 'agents', each.agent).reads.includes(source.id)).at(0)
      return thread === undefined ? [] : [{ id: `${thread.id}:${source.id}`, label: source.name, hint: source.place, also: said(source.text) }]
    }),
  },
  {
    // `C-refunds:412` is a case of a set, a name without a number the set itself.
    key: 'tests', icon: 'list-checks', to: (id) => { const [set = '', n] = id.split(':'); return linkTo('tests.detail', { id: set }, n === undefined ? {} : { case: n }) },
    find: (state, text) => [
      ...state.sets.filter((set) => holds(text, set.name, nameOf(state, set.agent))).map((set) => ({ id: set.id, label: set.name, hint: nameOf(state, set.agent) })),
      ...state.cases.filter((each) => holds(text, each.title, each.story, `#${each.n}`)).map((each) => ({ id: `${each.set}:${each.n}`, label: each.title, hint: `${get(state, 'sets', each.set).name}, ${each.n}`, also: said(each.story) })),
    ],
  },
  {
    key: 'runs', icon: 'play', to: (id) => linkTo('runs.detail', { id }) ?? linkTo('desk', {}, { item: id }),
    find: (state, text, when) => {
      const about = new Map<Id, string[]>()
      for (const request of state.requests) about.set(request.run, [...new Set([...(about.get(request.run) ?? []), ...bookingsOf(request)])])
      return [...state.runs].reverse().flatMap((run) => {
        const hint = `${nameOf(state, run.agent)}, ${when(run.startedAt)}`
        const around = [run.title, run.line, run.id, hint]
        const also = oneOf(about.get(run.id) ?? [], text, ...around)
        return also.length > 0 || holds(text, ...around) ? [{ id: run.id, label: run.title, hint, also: [...also, run.line] }] : []
      })
    },
  },
]

/** The first few, and how many there are: those whose own name was typed before those that only have to do with it, and a word that is what was typed ("wind") before one that begins with it or has it inside ("window"). */
function answerOf(all: PaletteResult[], text: string, first: number): PaletteAnswer {
  const near = all.map((result) => ({ result, by: closeness(result.label, text) * 10 + closeness([result.hint, ...(result.also ?? [])].join(' '), text) })).sort((left, right) => right.by - left.by)
  return { results: near.slice(0, first).map(({ result }) => result), total: all.length }
}
/** What was read and does not stand in the row, sentence by sentence: the one it was found by is shown. */
const said = (text: string): string[] => text.split(/\n+|(?<=[.!?])\s+/).map((each) => each.replace(/^[\s#>*|-]+|[|*]+/g, ' ').trim())
export function searchGroups(state: () => State, label: (key: string) => string, when: (at: number) => string): PaletteGroup[] {
  return kinds.filter(({ to }) => to('x') !== undefined).map(({ key, icon, find }) => ({ key, icon, label: label(key), known: (id) => find(state(), '', when).find((each) => each.id === id), search: (_connection, text) => answerOf(find(state(), text, when), text, key === 'runs' ? mostRuns : most) }))
}
export const resultLink = (group: string, id: string): RouteLocationRaw | undefined => kinds.find(({ key }) => key === group)?.to(id)
