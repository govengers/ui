// Working through what waits: which list is on the screen, which conversation is open, and what Done,
// Later and Mark unread do to both. CatchUp.vue draws it; the address holds the tab and what is open.
import { computed, onScopeDispose, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useNow } from '../../../../../../ui/now'
import { useSample } from '../../../sample'
import { useAct } from '../../act'
import { finishItem, markRead, markUnread, readPlace, reopenItem, showFresh, snoozeItem } from '../../commands/triage'
import { finished, following, keepOrder, others, placeOfItem, putAside, waiting, type Entry, type Following } from '../../derive/catchup'
import { placeId, unreadAt } from '../../derive/places'
import { state } from '../../state'
import { places } from '../../store'
import { momentOf } from '../../time'
import type { Id, Moment, Place } from '../../types'
import { useWords } from '../../words'

export type Tab = 'waiting' | 'later' | 'done'

/** `alone`: one region at a time (a phone); then nothing is open until somebody opens it. */
export function useTriage(alone: () => boolean) {
  const { t } = useI18n()
  const { clock } = useSample()
  const route = useRoute()
  const router = useRouter()
  const { act } = useAct()
  const words = useWords()
  const minute = useNow('minute')
  const now = (): Moment => momentOf(minute.value)

  const tab = computed<Tab>(() => (route.query['tab'] === 'later' || route.query['tab'] === 'done' ? route.query['tab'] : 'waiting'))
  const go = (query: { tab?: Tab; open?: Id | undefined }, back = false): void => {
    const next = { tab: tab.value, open: undefined, ...query }
    void router[back ? 'push' : 'replace']({ query: { ...(next.tab === 'waiting' ? {} : { tab: next.tab }), ...(next.open === undefined ? {} : { open: next.open }) } })
  }

  // ---- the lists ----
  showFresh()
  const all = computed(() => waiting(state, now(), state.workspace, places.value))
  const fresh = computed(() => all.value.filter(({ item }) => item.fresh))
  const order = ref<Id[]>([])
  watch(() => all.value.filter(({ item }) => !item.fresh).map(({ id }) => id), (ids) => { order.value = keepOrder(order.value, ids) }, { immediate: true, flush: 'sync' })
  const forYou = computed(() => order.value.flatMap((id) => all.value.find((entry) => entry.id === id && !entry.item.fresh) ?? []))
  const later = computed(() => putAside(state, now(), places.value))
  const done = computed(() => finished(state, places.value))
  const entries = computed<Entry[]>(() => ({ waiting: forYou.value, later: later.value, done: done.value })[tab.value])

  /** What is followed and read stays in the list while it is open. */
  const reading = ref<Following>()
  const followed = computed(() => {
    const found = following(state, now(), places.value)
    const kept = reading.value
    return kept === undefined || found.some(({ id }) => id === kept.id) ? found : [...found, { ...kept, unread: 0 }]
  })
  const rest = computed(() => others(state, now(), places.value).filter(({ id }) => id !== reading.value?.id))

  // ---- what is open ----
  const asked = computed(() => (typeof route.query['open'] === 'string' ? route.query['open'] : undefined))
  /** The id of the open row. Beside the list there is always one: the first, until another is chosen. */
  const open = computed<Id | undefined>(() => (asked.value !== undefined && placeAt(asked.value) !== undefined ? asked.value : alone() ? undefined : entries.value[0]?.id))
  const entry = computed(() => entries.value.find(({ id }) => id === open.value))
  const place = computed(() => (open.value === undefined ? undefined : placeAt(open.value)))
  function placeAt(id: Id): Place | undefined {
    const item = state.items[id]
    if (item !== undefined) return placeOfItem(item)
    if (state.conversations[id] !== undefined) return { conversation: id }
    const message = state.messages[id]
    return message && { conversation: message.in, thread: id }
  }
  /** The first message that was new when it was opened: the line above it stays while one reads. */
  const newFrom = ref<Id>()
  /** Marked unread by hand: it stays so while it is on the screen. */
  let left: Id | undefined
  let stopReading: () => void = () => undefined
  onScopeDispose(() => stopReading())
  watch(open, (id) => {
    const at = place.value
    left = undefined
    reading.value = tab.value === 'waiting' && entry.value === undefined ? [...following(state, now(), places.value), ...others(state, now(), places.value)].find((each) => each.id === id) : undefined
    newFrom.value = at && unreadAt(state, at)[0]?.id
  }, { immediate: true })
  // Read after a second on the screen: passing by is not reading. What comes in meanwhile is read, too.
  watch(() => [open.value, place.value === undefined ? 0 : unreadAt(state, place.value).length] as const, ([id, unread]) => {
    stopReading()
    const at = place.value
    if (at === undefined || unread === 0 || left === id) return
    stopReading = clock.after(1000, () => { if (open.value === id) readPlace(at) })
  }, { immediate: true })

  const choose = (id: Id | undefined): void => go({ open: id }, alone() && id !== undefined)
  /** The row under it, or above when it was the last. */
  function neighbour(id: Id): Id | undefined {
    const at = entries.value.findIndex((each) => each.id === id)
    return (entries.value[at + 1] ?? entries.value[at - 1])?.id
  }
  async function leave(id: Id, text: string, command: Parameters<typeof act>[1]): Promise<void> {
    const next = open.value === id ? neighbour(id) : open.value
    if (await act(text, command)) go({ open: next })
  }

  return {
    tab, fresh, forYou, later, done, entries, followed, rest, open, entry, place, newFrom,
    choose,
    chooseTab: (next: Tab): void => go({ tab: next }),
    showFresh,
    finish: (id: Id): Promise<void> => leave(id, t('chat.item.finished', { title: titleOf(id) }), () => finishItem({ id })),
    snooze: (id: Id, until: Moment | undefined): Promise<void> => leave(id, until === undefined ? t('chat.item.putAsideOpen', { title: titleOf(id) }) : t('chat.item.putAside', { title: titleOf(id), when: words.at(until) }), () => snoozeItem({ id, until })),
    reopen: (id: Id): Promise<void> => leave(id, t('chat.item.reopened', { title: titleOf(id) }), () => reopenItem({ id })),
    markRead: (which: readonly Following[]): Promise<boolean> => act(t('chat.item.markedRead', which.length), () => markRead({ places: which.map((each) => each.place) })),
    /** From this message on, or from the first of today: the line moves there. */
    async markUnread(id: Id, message?: Id): Promise<void> {
      const at = placeAt(id)
      const from = message ?? newFrom.value ?? (at && places.value.get(placeId(at))?.at(-1)?.id)
      if (at === undefined || from === undefined) return
      left = id
      if (await act(t('chat.item.markedUnread', { title: titleOf(id) }), () => markUnread({ place: at, message: from }))) newFrom.value = from
    },
  }

  function titleOf(id: Id): string {
    const found = [...entries.value, ...all.value].find((each) => each.id === id)
    if (found !== undefined) return words.aboutOf(found)
    const at = placeAt(id)
    return at === undefined ? '' : words.titleOf(at)
  }
}
export type Triage = ReturnType<typeof useTriage>
