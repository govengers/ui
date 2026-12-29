// Working through what waits: which list is on the screen, which conversation is open, and what Done,
// Later and Mark unread do to both. CatchUp.vue draws it; the address holds the tab and what is open.
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useNow } from '../../../../../../ui/now'
import { useAct } from '../../act'
import { finishItem, markRead, markUnread, reopenItem, snoozeItem } from '../../commands/triage'
import { finished, following, keepOrder, others, placeOfItem, putAside, waiting, type Entry, type Following } from '../../derive/catchup'
import { isMine, placeId, unreadFrom } from '../../derive/places'
import { useReading } from '../../reading'
import { state } from '../../state'
import { places } from '../../store'
import { momentOf } from '../../time'
import type { Id, Moment, Place } from '../../types'
import { useWords } from '../../words'

export type Tab = 'waiting' | 'later' | 'done'

/** `alone`: one region at a time (a phone); then nothing is open until somebody opens it. */
export function useTriage(alone: () => boolean) {
  const { t } = useI18n()
  const route = useRoute()
  const router = useRouter()
  const { act } = useAct()
  const words = useWords()
  const minute = useNow('minute')
  const now = (): Moment => momentOf(minute.value)

  /** Where somebody is taken along to, until the address says it, too. */
  const along = shallowRef<{ tab: Tab; open: Id }>()
  const tab = computed<Tab>(() => along.value?.tab ?? (route.query['tab'] === 'later' || route.query['tab'] === 'done' ? route.query['tab'] : 'waiting'))
  const go = async (query: { tab?: Tab; open?: Id | undefined }, back = false): Promise<void> => {
    const next = { tab: tab.value, open: undefined, ...query }
    await router[back ? 'push' : 'replace']({ query: { ...(next.tab === 'waiting' ? {} : { tab: next.tab }), ...(next.open === undefined ? {} : { open: next.open }) } })
  }

  // ---- the lists ----
  const all = computed(() => waiting(state, now(), state.workspace, places.value))
  const order = ref<Id[]>([])
  watch(() => all.value.map(({ id }) => id), (ids) => { order.value = keepOrder(order.value, ids) }, { immediate: true, flush: 'sync' })
  const forYou = computed(() => order.value.flatMap((id) => all.value.find((entry) => entry.id === id) ?? []))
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

  /** There is a row to open. */
  const some = computed(() => entries.value.length > 0 || (tab.value === 'waiting' && followed.value.length + rest.value.length > 0))

  // ---- what is open ----
  const asked = computed(() => along.value?.open ?? (typeof route.query['open'] === 'string' ? route.query['open'] : undefined))
  /** The one that is open without having been chosen: the first when the list came. It stays that one when another comes in above it, or somebody would lose the field they are writing in. */
  const first = ref<Id>()
  watch([tab, () => entries.value[0]?.id, () => state.workspace], ([now, id, workspace], [before, , was]) => {
    const at = first.value === undefined ? undefined : placeAt(first.value)
    if (now !== before || workspace !== was || at === undefined || !isMine(state, at.conversation)) first.value = id
  }, { immediate: true, flush: 'sync' })
  /** The id of the open row. Beside the list there is always one. */
  const open = computed<Id | undefined>(() => (asked.value !== undefined && placeAt(asked.value) !== undefined ? asked.value : alone() ? undefined : first.value))
  const entry = computed(() => entries.value.find(({ id }) => id === open.value))
  const place = computed(() => (open.value === undefined ? undefined : placeAt(open.value)))
  function placeAt(id: Id): Place | undefined {
    const item = state.items[id]
    if (item !== undefined) return placeOfItem(item)
    if (state.conversations[id] !== undefined) return { conversation: id }
    const message = state.messages[id]
    return message && { conversation: message.in, thread: id }
  }
  const { newFrom, seen, read, leaveUnread } = useReading(() => place.value)
  watch(open, (id) => {
    reading.value = tab.value === 'waiting' && entry.value === undefined ? [...following(state, now(), places.value), ...others(state, now(), places.value)].find((each) => each.id === id) : undefined
  }, { immediate: true })

  /** While a row leaves, this file says which one is next, not the list: after the last one that waits, none. */
  let leaving = false
  const choose = (id: Id | undefined): void => { if (!leaving) void go({ open: id }, alone() && id !== undefined) }
  // What was put aside or done waits again: its time has come, somebody has written, an approval was taken back. Whoever has it open goes along with it,
  // at once: a list that has lost its row and is still the same one would open the next.
  watch(() => tab.value !== 'waiting' && forYou.value.some(({ id }) => id === open.value), async (again) => {
    if (!again || leaving) return
    along.value = { tab: 'waiting', open: open.value! }
    await go(along.value)
    along.value = undefined
  }, { flush: 'sync' })
  /** The row under it, or above when it was the last. */
  function neighbour(id: Id): Id | undefined {
    const at = entries.value.findIndex((each) => each.id === id)
    return (entries.value[at + 1] ?? entries.value[at - 1])?.id
  }
  async function leave(id: Id, text: string, command: Parameters<typeof act>[1]): Promise<void> {
    const next = open.value === id ? neighbour(id) : open.value
    leaving = true
    if (await act(text, command)) {
      first.value = next
      await go({ open: next })
    }
    await nextTick()
    leaving = false
  }

  /** On a phone what is said about it stays one line: there is little room, and one has just seen it. */
  const brief = alone
  function asideText(id: Id, until: Moment | undefined): string {
    if (until === undefined) return brief() ? t('chat.item.later') : t('chat.item.putAsideOpen', { title: titleOf(id) })
    const when = words.at(until)
    return brief() ? t('chat.reason.kept', { when }) : t('chat.item.putAside', { title: titleOf(id), when })
  }

  return {
    tab, forYou, later, done, entries, followed, rest, some, open, entry, place, newFrom, seen, read,
    choose,
    chooseTab: (next: Tab): void => void go({ tab: next }),
    finish: (id: Id): Promise<void> => leave(id, brief() ? t('chat.item.done') : t('chat.item.finished', { title: titleOf(id) }), () => finishItem({ id })),
    snooze: (id: Id, until: Moment | undefined): Promise<void> => leave(id, asideText(id, until), () => snoozeItem({ id, until })),
    reopen: (id: Id): Promise<void> => leave(id, t('chat.item.reopened', { title: titleOf(id) }), () => reopenItem({ id })),
    markRead: (which: readonly Following[]): Promise<boolean> => act(t('chat.item.markedRead', which.length), () => markRead({ places: which.map((each) => each.place) })),
    /** From this message on, or from the first of today: the line moves there. */
    async markUnread(id: Id, message?: Id): Promise<void> {
      const at = placeAt(id)
      const from = message === undefined ? newFrom.value ?? (at && places.value.get(placeId(at))?.at(-1)?.id) : at && unreadFrom(state, at, message)
      if (at === undefined || from === undefined) return
      if (await act(t('chat.item.markedUnread', { title: titleOf(id) }), () => markUnread({ place: at, message: from }))) leaveUnread(from)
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
