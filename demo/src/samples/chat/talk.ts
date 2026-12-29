// One conversation or thread on the screen: what stands in it, how far back it is loaded, who is typing,
// and what is being written. parts/Talk.vue draws it, in Catch up beside the list and as a view of its own.
import { computed, onScopeDispose, ref, watch } from 'vue'
import { saveDraft, sendMessage, writeAgain, type Sent } from './commands/write'
import { isMine, memberCount, personOf, placeId, threadOf } from './derive/places'
import { latency } from './server'
import { useSample } from '../sample'
import { state } from './state'
import { places } from './store'
import type { Conversation, Id, Message, Person, Place, Thread } from './types'

/** How many messages stand there at first, and how many come with each step back. */
const first = 10
const step = 20

export function useTalk(place: () => Place) {
  const { show } = useSample()
  const id = computed(() => placeId(place()))
  const conversation = computed<Conversation | undefined>(() => state.conversations[place().conversation])
  const thread = computed<Thread | undefined>(() => (place().thread === undefined ? undefined : threadOf(state, place().thread!)))
  const root = computed<Message | undefined>(() => (place().thread === undefined ? undefined : state.messages[place().thread!]))
  const all = computed<readonly Message[]>(() => places.value.get(id.value) ?? [])

  // ---- how far back ----
  /** Older messages that are not on the screen yet. A thread is always there as a whole. */
  const hidden = ref(0)
  const fetching = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  onScopeDispose(() => clearTimeout(timer))
  watch(id, () => {
    clearTimeout(timer)
    fetching.value = false
    hidden.value = place().thread === undefined ? Math.max(0, all.value.length - first) : 0
  }, { immediate: true })
  function loadOlder(): void {
    if (hidden.value === 0 || fetching.value) return
    fetching.value = true
    timer = setTimeout(() => {
      hidden.value = Math.max(0, hidden.value - step)
      fetching.value = false
    }, show.value === 'slow' ? latency.slow : latency.normal)
  }
  /** Goes back as far as this message: a search, a link and an outcome lead to old ones, too. */
  function reveal(message: Id): void {
    const at = all.value.findIndex((each) => each.id === message)
    if (at >= 0 && at < hidden.value) hidden.value = at
  }
  const messages = computed<readonly Message[]>(() => [
    ...(root.value === undefined ? [] : [root.value]),
    // What was deleted leaves its place only where somebody has answered it.
    ...all.value.slice(hidden.value).filter((message) => message.deletedAt === undefined || (places.value.get(message.id)?.length ?? 0) > 0),
  ])

  // ---- people ----
  const people = computed<Person[]>(() => {
    // In a thread: who wrote in it, and who follows it.
    const ids = thread.value !== undefined ? [...new Set([...messages.value.filter(({ deletedAt }) => deletedAt === undefined).map(({ from }) => from), ...thread.value.followers])] : conversation.value?.kind === 'channel' ? conversation.value.members : [...(conversation.value?.people ?? []), state.me]
    return ids.map((each) => personOf(state, each))
  })
  const count = computed(() => (thread.value === undefined && conversation.value?.kind === 'channel' ? memberCount(conversation.value) : people.value.length))
  const typing = computed<Person[]>(() => (state.typing[id.value] ?? []).map((each) => personOf(state, each)))
  /** Why nothing can be written here; undefined when it can. */
  const closed = computed<'archived' | 'postOnly' | 'notMember' | undefined>(() => {
    const at = conversation.value
    if (at?.kind !== 'channel') return undefined
    if (at.archivedAt !== undefined) return 'archived'
    if (!isMine(state, at.id)) return 'notMember'
    return place().thread === undefined && at.postOnly?.includes(state.me) === false ? 'postOnly' : undefined
  })

  // ---- writing ----
  const draft = computed({
    get: () => state.drafts[id.value]?.text ?? '',
    set: (text: string) => void saveDraft({ place: place(), text, files: state.drafts[id.value]?.files ?? [] }),
  })
  /** The files that go along with it. They stay with the draft, as its words do. */
  const files = computed({
    get: () => state.drafts[id.value]?.files ?? [],
    set: (next: readonly Id[]) => void saveDraft({ place: place(), text: draft.value, files: next }),
  })
  const takeBack = ({ text, files }: { text: string; files?: readonly Id[] | undefined }): void => void writeAgain({ place: place(), text, files })
  let sent: ReturnType<typeof sendMessage> | undefined
  const send = (what: Omit<Sent, 'place'>): ReturnType<typeof sendMessage> => (sent = sendMessage({ place: place(), ...what }))
  /** Whether what was sent last has got there: not when it was refused, waits for the line, or was deleted on its way. */
  async function arrived(): Promise<boolean> {
    const last = sent
    await last?.sending
    const there = last && state.messages[last.id]
    return there !== undefined && there.state === undefined && there.deletedAt === undefined
  }

  return { id, conversation, thread, root, messages, hidden, fetching, loadOlder, reveal, people, count, typing, closed, draft, files, takeBack, send, arrived }
}
export type Talk = ReturnType<typeof useTalk>
