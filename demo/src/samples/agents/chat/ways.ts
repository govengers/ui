// Addresses inside the chat, from wherever somebody goes there: a conversation, a document in one of its
// versions, the passage a sentence stands on.
import { useRoute, type RouteLocationRaw } from 'vue-router'
import type { Cite, Id } from '../model'
import { linkTo } from '../routes'
import { pathOf } from '../rules/chat'
import { get } from '../rules/tables'
import { useStore } from '../store'

export interface Ways {
  toList(): RouteLocationRaw
  /** `open`: with its last document beside it; `at`: at one of its messages. */
  toThread(id: Id, open?: boolean, at?: Id): RouteLocationRaw
  toDocument(id: Id, version?: number, compare?: boolean): RouteLocationRaw
  toSource(message: Id, cite: Cite): RouteLocationRaw
  lastDocument(thread: Id): Id | undefined
}
export function useWays(): Ways {
  const { state } = useStore()
  const route = useRoute()
  /** What the list is searched for stays while one goes from conversation to conversation. The Desk has a search of its own. */
  const kept = (): Record<string, string> => (route.meta['frame'] === 'chat' && typeof route.query['find'] === 'string' ? { find: route.query['find'] } : {})
  const to = (thread: Id, query: Record<string, string> = {}): RouteLocationRaw => linkTo('chat.thread', { id: thread }, { ...kept(), ...query })!
  const lastDocument = (of: Id): Id | undefined => pathOf(state.value, of).filter(({ message }) => message.opens !== null).at(-1)?.message.opens ?? undefined
  return {
    lastDocument,
    toList: () => linkTo('chat', {}, kept())!,
    toThread(of, open = false, at) {
      const document = open ? lastDocument(of) : undefined
      return to(of, { ...(document === undefined ? {} : { open: document }), ...(at === undefined ? {} : { at }) })
    },
    toDocument(doc, version, compare = false) {
      const { thread, versions } = get(state.value, 'docs', doc)
      return to(thread, { open: doc, ...(version === undefined || version === versions.at(-1)!.n ? {} : { version: String(version) }), ...(compare ? { compare: '1' } : {}) })
    },
    toSource: (message, cite) => to(get(state.value, 'messages', message).thread, { open: cite.source, at: `${message}.${cite.n}` }),
  }
}
