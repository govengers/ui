// What the address of the chat says: which conversation, and what is open beside it, a document in one
// of its versions or a source at the passage an answer quotes.
import { computed, type ComputedRef } from 'vue'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'
import type { Cite, Doc, DocVersion, Id, Source, Thread } from '../model'
import { linkTo } from '../routes'
import { claimOf, isMine, pathOf, type Turn } from '../rules/chat'
import { find, get } from '../rules/tables'
import { useStore } from '../store'

export type Opened =
  | { kind: 'document'; id: Id; doc: Doc; version: DocVersion; /** Beside the version before it. */ compare: boolean }
  | { kind: 'source'; id: Id; source: Source; cite: Cite | undefined; /** The sentence of the answer that stands on it. */ claim: string | undefined }

export interface Chat {
  /** A conversation is being begun, with this agent if one was named. */
  beginning: ComputedRef<boolean>
  agent: ComputedRef<Id | undefined>
  thread: ComputedRef<Thread | undefined>
  /** The address names a conversation that is not there. */
  unknown: ComputedRef<boolean>
  path: ComputedRef<Turn[]>
  opened: ComputedRef<Opened | undefined>
  /** The address says which one it is; without it the newest of one's own stands there. */
  named: ComputedRef<boolean>
  toThread(id: Id, open?: boolean): RouteLocationRaw
  toDocument(id: Id, version?: number, compare?: boolean): RouteLocationRaw
  toSource(message: Id, cite: Cite): RouteLocationRaw
  /** Back to the conversation alone, or to the list. */
  close(what: 'opened' | 'thread'): void
}

export function useChat(): Chat {
  const route = useRoute()
  const router = useRouter()
  const { state } = useStore()
  const word = (from: unknown): string => (typeof from === 'string' ? from : '')
  const id = computed(() => word(route.params['id']))
  const beginning = computed(() => id.value === 'new' || (id.value === '' && !state.value.threads.some((each) => isMine(state.value, each)) && state.value.agents.length > 0))
  const newest = computed(() => state.value.threads.filter((each) => isMine(state.value, each)).reduce<Thread | undefined>((last, each) => (last !== undefined && last.at >= each.at ? last : each), undefined))
  const thread = computed(() => (beginning.value ? undefined : id.value === '' ? newest.value : find(state.value, 'threads', id.value)))
  const path = computed(() => (thread.value === undefined ? [] : pathOf(state.value, thread.value.id)))
  const lastDocument = (of: Id): Id | undefined => pathOf(state.value, of).filter(({ message }) => message.opens !== null).at(-1)?.message.opens ?? undefined

  const opened = computed<Opened | undefined>(() => {
    if (thread.value === undefined) return undefined
    const open = word(route.query['open']) || (id.value === '' ? lastDocument(thread.value.id) : undefined)
    const doc = find(state.value, 'docs', open)
    if (doc !== undefined && doc.thread === thread.value.id) {
      const version = doc.versions.find(({ n }) => n === Number(route.query['version'])) ?? doc.versions.at(-1)!
      return { kind: 'document', id: doc.id, doc, version, compare: route.query['compare'] !== undefined && version.n > 1 }
    }
    const source = find(state.value, 'sources', open)
    if (source === undefined) return undefined
    const [message = '', n = ''] = word(route.query['at']).split('.')
    const said = find(state.value, 'messages', message)
    return { kind: 'source', id: source.id, source, cite: said?.cites.find((cite) => cite.n === Number(n)), claim: said === undefined ? undefined : claimOf(said.text, Number(n)) }
  })

  const to = (thread_: Id, query: Record<string, string> = {}): RouteLocationRaw => linkTo('chat.thread', { id: thread_ }, query)!
  function back(address: RouteLocationRaw): void {
    // One step back in the history where that is the same place, so that Back does not open again what was closed.
    const before: unknown = history.state?.back
    if (typeof before === 'string' && router.resolve(before).fullPath === router.resolve(address).fullPath) router.back()
    else void router.push(address)
  }

  return {
    beginning, thread, path, opened,
    agent: computed(() => find(state.value, 'agents', word(route.query['agent']))?.id),
    unknown: computed(() => !beginning.value && id.value !== '' && thread.value === undefined),
    named: computed(() => id.value !== ''),
    toThread(of, open = false) {
      const document = open ? lastDocument(of) : undefined
      return to(of, document === undefined ? {} : { open: document })
    },
    toDocument(doc, version, compare = false) {
      const { thread: of, versions } = get(state.value, 'docs', doc)
      return to(of, { open: doc, ...(version === undefined || version === versions.at(-1)!.n ? {} : { version: String(version) }), ...(compare ? { compare: '1' } : {}) })
    },
    toSource: (message, cite) => to(thread.value!.id, { open: cite.source, at: `${message}.${cite.n}` }),
    close: (what) => back(what === 'thread' ? linkTo('chat')! : to(thread.value!.id)),
  }
}
