// What the address of the chat says: which conversation, and what is open beside it, a document in one
// of its versions or a source at the passage an answer quotes.
import { computed, shallowRef, watch, type ComputedRef } from 'vue'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'
import type { Cite, Doc, DocVersion, Id, Moment, Source, Thread } from '../model'
import { claimOf, isMine, pathOf, type Turn } from '../rules/chat'
import { find } from '../rules/tables'
import { useStore } from '../store'
import { useWays, type Ways } from './ways'

export type Opened =
  | { kind: 'document'; id: Id; doc: Doc; version: DocVersion; /** Beside the version before it. */ compare: boolean }
  | { kind: 'source'; id: Id; source: Source; cite: Cite | undefined; /** The sentence of the answer that stands on it. */ claim: string | undefined; /** When that answer has read it. */ read: Moment | undefined }

export interface Chat extends Ways {
  /** A conversation is being begun, with this agent if one was named. */
  beginning: ComputedRef<boolean>
  agent: ComputedRef<Id | undefined>
  thread: ComputedRef<Thread | undefined>
  /** The address names a conversation that is not there. */
  unknown: ComputedRef<boolean>
  path: ComputedRef<Turn[]>
  opened: ComputedRef<Opened | undefined>
  /** The source that was opened last in this conversation: its tab stays while a document is read. */
  source: ComputedRef<{ id: Id; name: string; to: RouteLocationRaw } | undefined>
  /** The message a search led to. */
  at: ComputedRef<Id | undefined>
  /** The address says which one it is; without it the newest of one's own stands there. */
  named: ComputedRef<boolean>
  /** Back to the conversation alone, or to the list. */
  close(what: 'opened' | 'thread'): void
}

export function useChat(): Chat {
  const route = useRoute()
  const router = useRouter()
  const { state } = useStore()
  const ways = useWays()
  const word = (from: unknown): string => (typeof from === 'string' ? from : '')
  const id = computed(() => word(route.params['id']))
  const beginning = computed(() => id.value === 'new' || (id.value === '' && !state.value.threads.some((each) => isMine(state.value, each)) && state.value.agents.length > 0))
  const newest = computed(() => state.value.threads.filter((each) => isMine(state.value, each)).reduce<Thread | undefined>((last, each) => (last !== undefined && last.at >= each.at ? last : each), undefined))
  const thread = computed(() => (beginning.value ? undefined : id.value === '' ? newest.value : find(state.value, 'threads', id.value)))
  const path = computed(() => (thread.value === undefined ? [] : pathOf(state.value, thread.value.id)))

  const opened = computed<Opened | undefined>(() => {
    if (thread.value === undefined) return undefined
    const open = word(route.query['open']) || (id.value === '' ? ways.lastDocument(thread.value.id) : undefined)
    const doc = find(state.value, 'docs', open)
    if (doc !== undefined && doc.thread === thread.value.id) {
      const version = doc.versions.find(({ n }) => n === Number(route.query['version'])) ?? doc.versions.at(-1)!
      return { kind: 'document', id: doc.id, doc, version, compare: route.query['compare'] !== undefined && version.n > 1 }
    }
    const source = find(state.value, 'sources', open)
    if (source === undefined) return undefined
    const [message = '', n = ''] = word(route.query['at']).split('.')
    const said = find(state.value, 'messages', message)
    return { kind: 'source', id: source.id, source, cite: said?.cites.find((cite) => cite.n === Number(n)), claim: said === undefined ? undefined : claimOf(said.text, Number(n)), read: said?.at }
  })

  const last = shallowRef<{ of: Id; id: Id; name: string; to: RouteLocationRaw }>()
  watch(opened, (now) => { if (now?.kind === 'source' && now.cite !== undefined) last.value = { of: thread.value!.id, id: now.id, name: now.source.name, to: ways.toSource(word(route.query['at']).split('.')[0]!, now.cite) } }, { immediate: true, flush: 'sync' })

  function back(address: RouteLocationRaw): void {
    // One step back in the history where that is the same place, so that Back does not open again what was closed.
    const before: unknown = history.state?.back
    if (typeof before === 'string' && router.resolve(before).fullPath === router.resolve(address).fullPath) router.back()
    else void router.push(address)
  }

  return {
    ...ways, beginning, thread, path, opened,
    source: computed(() => (last.value?.of === thread.value?.id ? last.value : undefined)),
    at: computed(() => path.value.find(({ message }) => message.id === route.query['at'])?.message.id),
    agent: computed(() => find(state.value, 'agents', word(route.query['agent']))?.id),
    unknown: computed(() => !beginning.value && id.value !== '' && thread.value === undefined),
    named: computed(() => id.value !== ''),
    close: (what) => back(what === 'thread' ? ways.toList() : ways.toThread(thread.value!.id)),
  }
}
