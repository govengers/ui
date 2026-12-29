<script setup lang="ts" generic="Query extends ListQuery, Item extends NotificationLike">
// NotificationInbox: the bell, and what happened while the person was elsewhere. What waits for them
// stands apart from what is only news, one press leads to the thing, and the number on the bell is the
// one the rows say. On a phone it opens as a Sheet.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RouteLocationRaw } from 'vue-router'
import type { ListQuery, ListResponse, LiveTarget, MutationTarget, NoParameters } from '@/api/runtime'
import { useLive, useLiveConnection, useLiveList } from '@/api/vue'
import Banner from '../../Banner/Banner.vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import Popover from '../../Popover/Popover.vue'
import Sheet from '../../Sheet/Sheet.vue'
import { useFailure } from '../../failure'
import { useNow } from '../../now'
import { useSteady } from '../../steady'
import { errorText } from '../../submit'
import { toast } from '../../Toast/toast'
import { sectionsOf, short, type NotificationLike, type NotificationSigns } from './inbox'
import InboxList from './InboxList.vue'
import { useHeld, useMarks } from './useInbox'

const props = withDefaults(defineProps<{
  /** The user's notifications, newest first by the read's default sort, e.g. live.notifications. */
  target: LiveTarget<Query, ListResponse<Item>>
  /** The server's numbers, e.g. live.notificationCount; without it the bell counts the loaded rows. */
  count?: LiveTarget<NoParameters, { unread: number; needsYou?: number }> | undefined
  /** Whether somebody or something waits for this person: those stand on top until this says no, and the bell counts them. */
  needsYou?: ((item: Item) => boolean) | undefined
  /** Who or what a row is about, and until when. */
  signs?: ((item: Item) => NotificationSigns) | undefined
  /** Marks one read; an upserts effect on the list's target shows it at once. */
  markRead: MutationTarget<{ id: string }, undefined, Item>
  /** Takes that back. With it a row can be marked as unread, and "mark all" be undone. */
  markUnread?: MutationTarget<{ id: string }, undefined, Item> | undefined
  markAllRead: MutationTarget<NoParameters, undefined, unknown>
  /** Rows loaded at once. */
  limit?: number | undefined
  /** The full notifications page, shown as "All notifications". */
  to?: RouteLocationRaw | undefined
}>(), { limit: 20 })

const { t, locale } = useI18n()
const connection = useLiveConnection()
const list = useLiveList(props.target, { limit: props.limit })
const counted = props.count ? useLive(props.count) : undefined
const at = useNow()

const popover = useTemplateRef<InstanceType<typeof Popover>>('popover')
const rows = useTemplateRef<{ focusRow: (at: number) => Promise<void> }>('rows')
const root = useTemplateRef<HTMLElement>('root')
const open = ref(false)
const sheet = ref(false)
const reading = computed(() => open.value || sheet.value)

const set = (current: typeof connection.value, call: MutationTarget<{ id: string }, undefined, Item>, item: Item, readAt: string | null): Promise<Item> =>
  current.call(call, { id: item.id }, undefined, { optimistic: { ...item, readAt } })
const { shown, held, arrived, letIn } = useHeld(() => list.items.value, () => reading.value, () => connection.value, () => !list.loading.value)
const marks = useMarks(connection, () => list.items.value, () => counted?.data.value?.unread, () => list.total.value, {
  read: (current, item) => set(current, props.markRead, item, new Date().toISOString()),
  unread: props.markUnread && ((current, item) => set(current, props.markUnread!, item, null)),
  all: (current) => current.call(props.markAllRead, {}, undefined),
}, () => shown.value)
watch(reading, async (reads) => {
  if (!reads) return marks.forget()
  // It begins where one begins to read, not where somebody was the last time.
  await nextTick()
  const body = root.value?.querySelector('.ui-popover__body')
  if (body) body.scrollTop = 0
})
/** A few by their names, many as a number: nobody listens to twenty of them. */
const news = computed(() => {
  const n = arrived.value.length
  return n === 0 ? '' : n > 3 ? t('ui.inboxNew', { n }, n) : t('ui.inboxArrived', { what: arrived.value.map(({ title }) => title).join('. ') })
})

const waits = (item: Item): boolean => props.needsYou?.(item) ?? false
const waiting = computed(() => list.items.value.filter(waits).length)
const words = computed(() => ({ locale: locale.value, t, at: at.value }))
const sections = computed(() => sectionsOf(shown.value.map((item) => ({ item, unread: marks.isUnread(item), signs: props.signs?.(item) })), waits, words.value))

/** Older ones come by a longer page, which every list read answers; at the server's longest one the page `to` goes on. */
const more = computed(() => (list.total.value ?? 0) > list.items.value.length && (list.stale.value || list.items.value.length >= (list.limit.value ?? 0)))
function grow(): void {
  list.limit.value = (list.limit.value ?? 0) + props.limit
}
/** Those that wait are never left out: it grows until all of them are here. */
const missing = computed(() => props.needsYou !== undefined && reading.value && !list.stale.value && more.value && (counted?.data.value?.needsYou ?? 0) > waiting.value)
watch(missing, (is) => { if (is) grow() })

const needs = computed(() => (props.needsYou ? Math.max(waiting.value, counted?.data.value?.needsYou ?? 0) : 0))
/** The server could not be asked for the number, or is not: there may be more among the older ones. */
const needed = computed(() => short(needs.value, !more.value || (counted !== undefined && counted.error.value === undefined)))
const unread = marks.unread
/** The application says what waits for a person: then that is the number, and a dot says that there is news. */
const figure = computed(() => (props.needsYou ? (needs.value > 0 ? needed.value : undefined) : unread.value.n > 0 ? short(unread.value.n, unread.value.exact) : undefined))
const name = computed(() => [
  t('ui.notifications'),
  ...(needs.value > 0 ? [t('ui.inboxNeedCount', { n: needed.value }, needs.value)] : []),
  ...(unread.value.n > 0 ? [t('ui.inboxUnread', { n: short(unread.value.n, unread.value.exact) })] : []),
].join(', '))

const narrow = (): boolean => matchMedia('(max-width: 48rem)').matches
function show(): void {
  if (narrow()) sheet.value = true
  else popover.value?.open()
}
function hide(): void {
  popover.value?.close()
  sheet.value = false
}
defineExpose({ open: show, close: hide })

async function follow(item: Item, event: MouseEvent): Promise<void> {
  const marked = marks.mark(item, true)
  // Opened in another tab: the person is still here, and goes on to the next one.
  if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey) hide()
  const why = await marked
  // Refused after the panel was closed: the bell counts it again, and nothing there would say why.
  if (why === undefined || reading.value) return
  toast({ variant: 'danger', message: t('ui.inboxStillUnread', { title: item.title }), detail: errorText(why, t) })
  if (marks.failure.value === why) marks.forget()
}

/** The Button that let them in is gone: the newest of them takes the focus. */
async function showNew(): Promise<void> {
  const first = held.value[0]?.id
  letIn()
  await rows.value?.focusRow(sections.value.flatMap(({ entries }) => entries).findIndex(({ item }) => item.id === first))
}
/** The first of the older ones takes the focus, right where the Button was. */
const from = ref<number>()
function older(): void {
  from.value = shown.value.length
  grow()
}
watch([shown, list.stale], ([now, stale]) => {
  if (from.value === undefined || stale) return
  if (now.length > from.value) void rows.value?.focusRow(from.value)
  from.value = undefined
})
const nothing = computed(() => !marks.undoAll.value && unread.value.n === 0 && unread.value.exact)
/** What came meanwhile is marked, too: so it comes in, and nothing is read that nobody could see. */
function all(): void {
  if (!marks.undoAll.value) letIn()
  void (marks.undoAll.value ?? marks.markAll)()
}
/** Undo is wanted now or never; to mark all is there all the time, and no more wanted than a row. */
const allVariant = computed(() => (marks.undoAll.value ? 'secondary' : 'ghost'))
const allAction = computed(() => (marks.undoAll.value ? props.markUnread : props.markAllRead)?.name)
const steady = useSteady(() => marks.undoAll.value !== undefined)

const { failure: old, trying } = useFailure(list)
/** What went wrong while there are rows stands below them: above them it would push every one of them down. */
const trouble = computed(() => {
  // The list first: "Try again" beside it reads the list, and is no way out of a mark that was refused.
  const failure = old.value ?? marks.failure.value
  return sections.value.length > 0 && failure ? errorText(failure, t) : undefined
})
const listed = computed(() => ({
  sections: sections.value, loading: list.loading.value, error: list.error.value && errorText(list.error.value, t), more: more.value, growing: from.value !== undefined, signs: props.signs !== undefined,
  actions: { read: props.markRead.name, unread: props.markUnread?.name },
  onFollow: follow, onMark: marks.mark, onOlder: older, onRetry: () => list.retry(),
}))
</script>

<template>
  <div ref="root" class="ui-inbox">
    <Popover ref="popover" v-model="open" class="ui-inbox__popover" align="end" :label="t('ui.notifications')">
      <template #trigger="{ toggle, expanded }">
        <span class="ui-inbox__bell">
          <Button variant="ghost" :label="name" v-bind="{ ...expanded, 'aria-expanded': reading, 'aria-controls': sheet ? undefined : expanded['aria-controls'] }" @click="narrow() ? show() : toggle()">
            <template #icon><Icon name="bell" class="ui-inbox__sign" :data-cut="figure ? 'count' : unread.n > 0 ? 'dot' : undefined" /></template>
          </Button>
          <span v-if="figure" class="ui-inbox__count" aria-hidden="true">{{ figure }}</span>
          <span v-else-if="unread.n > 0" class="ui-inbox__count" data-dot aria-hidden="true" />
        </span>
      </template>
      <div v-if="!sheet" class="ui-inbox__panel">
        <header class="ui-inbox__head">
          <h2 class="ui-inbox__title">{{ t('ui.notifications') }}</h2>
          <Button v-if="held.length > 0" size="sm" @click="showNew">{{ t('ui.inboxNew', { n: held.length }, held.length) }}</Button>
          <span v-if="sections.length > 0" class="ui-inbox__all" v-bind="steady">
            <Button :variant="allVariant" size="sm" :disabled="nothing" :loading="marks.marking.value" :data-action="allAction" @click="all">{{ t(marks.undoAll.value ? 'ui.undo' : 'ui.markAllRead') }}</Button>
          </span>
        </header>
        <InboxList ref="rows" v-bind="listed" />
      </div>
      <template v-if="!sheet && (to || trouble)" #actions>
        <Banner v-if="trouble" variant="danger">{{ trouble }}<template v-if="old !== undefined" #action><Button size="sm" :loading="trying" @click="list.retry()">{{ t('ui.retry') }}</Button></template></Banner>
        <Button v-if="to" variant="ghost" size="sm" :to="to" @click="hide">{{ t('ui.allNotifications') }}</Button>
      </template>
    </Popover>
    <Sheet v-model="sheet" :title="t('ui.notifications')">
      <template #header>
        <div class="ui-inbox__head" data-sheet>
          <h2 class="ui-inbox__title">{{ t('ui.notifications') }}</h2>
          <Button v-if="held.length > 0" size="sm" @click="showNew">{{ t('ui.inboxNew', { n: held.length }, held.length) }}</Button>
        </div>
      </template>
      <InboxList v-if="sheet" ref="rows" class="ui-inbox__sheet" v-bind="listed" />
      <!-- Under a modal the rest of the page says nothing. -->
      <p v-if="sheet" class="ui-visually-hidden" role="status">{{ news }}</p>
      <template v-if="to || sections.length > 0" #actions>
        <Banner v-if="trouble" variant="danger" class="ui-inbox__trouble">{{ trouble }}<template v-if="old !== undefined" #action><Button size="sm" :loading="trying" @click="list.retry()">{{ t('ui.retry') }}</Button></template></Banner>
        <Button v-if="to" variant="ghost" class="ui-inbox__way" :to="to" @click="hide">{{ t('ui.allNotifications') }}</Button>
        <span v-if="sections.length > 0" v-bind="steady"><Button :variant="allVariant" :disabled="nothing" :loading="marks.marking.value" :data-action="allAction" @click="all">{{ t(marks.undoAll.value ? 'ui.undo' : 'ui.markAllRead') }}</Button></span>
      </template>
    </Sheet>
    <p v-if="!sheet" class="ui-visually-hidden" role="status">{{ news }}</p>
  </div>
</template>

<style scoped>
.ui-inbox { display: contents; --ui-popover-h: min(36rem, 75dvh); }
.ui-inbox__bell { position: relative; display: inline-flex; }
/* On the shoulder of the bell, which is cut out around it: the bar behind may have any colour. */
.ui-inbox__count {
  --_r: 0.5625rem;
  position: absolute;
  inset-block-end: calc(50% + var(--ui-icon-md) / 2 - var(--_r));
  inset-inline-start: calc(50% + var(--ui-icon-md) / 2 - var(--_r));
  min-width: calc(2 * var(--_r));
  padding-inline: 0.3125rem;
  /* As a Badge with a number: round, unless the look has no round parts. */
  border-radius: min(var(--ui-radius-pill), calc(var(--ui-radius-badge) * 999));
  background: var(--ui-inbox-count, var(--ui-accent));
  color: var(--ui-inbox-on-count, var(--ui-on-accent));
  font-size: var(--ui-text-xs);
  font-weight: var(--ui-weight-semibold);
  line-height: calc(2 * var(--_r));
  text-align: center;
  pointer-events: none;
}
.ui-inbox__count[data-dot] { --_r: 0.25rem; height: calc(2 * var(--_r)); padding: 0; translate: -0.125rem 0.125rem; }
.ui-inbox__sign { --_x: 100%; }
[dir="rtl"] .ui-inbox__sign { --_x: 0%; }
.ui-inbox__sign[data-cut="count"] {
  /* The corner that goes with a square number: nothing where the number is round. */
  --_corner: clamp(0px, calc((1px - var(--ui-radius-badge)) * 999), 0.65rem);
  mask: radial-gradient(circle at var(--_x) 0, transparent 0.65rem, black 0.6875rem), linear-gradient(black, black) var(--_x) 0 / var(--_corner) var(--_corner) no-repeat;
  mask-composite: subtract;
}
.ui-inbox__sign[data-cut="dot"] { mask-image: radial-gradient(circle at calc(var(--_x) - 0.125rem) 0.125rem, transparent 0.34rem, black 0.375rem); }
@media (forced-colors: active) {
  .ui-inbox__count { forced-color-adjust: none; background: Highlight; color: HighlightText; }
}

/* The rows keep the edges of the panel, and what stands below them stays in sight: where they end is a line. A sentence
   there makes the panel no wider. */
.ui-inbox :deep(.ui-inbox__popover .ui-popover__body) { max-width: none; padding: 0; }
.ui-inbox :deep(.ui-inbox__popover .ui-popover__actions) { flex-direction: column; align-items: start; padding: var(--ui-space-1) var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
/* Its word stands on the edge of the rows' words. */
.ui-inbox :deep(.ui-inbox__popover .ui-popover__actions > .ui-button) { margin-inline-start: calc(-1 * var(--ui-space-1) - var(--ui-border-width)); }
.ui-inbox :deep(.ui-inbox__popover .ui-popover__actions > .ui-banner) { width: 0; min-width: 100%; }
/* Next to the rows: the Buttons below it stay where they are. */
.ui-inbox__trouble { flex: 1 1 100%; order: 1; }
.ui-inbox__panel { width: min(26rem, 100vw - 2 * var(--ui-space-2)); padding: 0 var(--ui-space-2) var(--ui-space-2); }
.ui-inbox__head { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2); }
.ui-inbox__panel > .ui-inbox__head { position: sticky; inset-block-start: 0; z-index: 2; min-height: calc(var(--ui-control-h-sm) + 2 * var(--ui-space-3)); margin-block-end: var(--ui-space-1); padding-inline: var(--ui-space-2) 0; background: var(--ui-raised); }
/* It keeps its height when the Button for new ones comes. */
.ui-inbox__head[data-sheet] { min-height: var(--ui-control-h-sm); }
.ui-inbox__title { font-size: var(--ui-text-md); }
.ui-inbox__head[data-sheet] > .ui-inbox__title { font-size: var(--ui-text-lg); }
.ui-inbox__all { margin-inline-start: auto; }
/* The way on where one begins to read, what changes something at the end; the word stands on the edge of the title. */
.ui-inbox :deep(.ui-dialog__actions) > .ui-inbox__way { flex: none; margin-inline: calc(-1 * var(--ui-control-h) * 0.4 - var(--ui-border-width)) auto; }
/* The ground of a pressed row reaches beyond the words, which keep the edge of the title. */
.ui-inbox__sheet { margin-inline: calc(-1 * var(--ui-space-2)); }
</style>
