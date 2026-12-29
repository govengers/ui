<script setup lang="ts" generic="Item extends NotificationLike">
// The rows of the inbox: what waits for the person on top, the others by day, and what stands there
// while they load, when they cannot be read and when there are none.
import { computed, nextTick, onBeforeUpdate, onUpdated, useId, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import EmptyState from '../../EmptyState/EmptyState.vue'
import Skeleton from '../../Skeleton/Skeleton.vue'
import { controlsIn, hold } from '../../focus'
import { useRows } from '../../rows'
import type { InboxSection, NotificationLike } from './inbox'
import InboxRow from './InboxRow.vue'

const props = defineProps<{
  sections: readonly InboxSection<Item>[]
  loading?: boolean | undefined
  /** Why there are no rows. */
  error?: string | undefined
  /** The rows will have a sign: so have their shapes while they load. */
  signs?: boolean | undefined
  /** There are older ones. */
  more?: boolean | undefined
  /** They are on their way. */
  growing?: boolean | undefined
  actions: { read: string; unread?: string | undefined }
}>()
const emit = defineEmits<{ follow: [item: Item, event: MouseEvent]; mark: [item: Item, read: boolean]; older: []; retry: [] }>()

const { t } = useI18n()
const id = useId()
const root = useTemplateRef<HTMLElement>('root')
const signed = computed(() => props.sections.some(({ entries }) => entries.some(({ signs }) => signs)))

/** Where one begins: the first row with something to press. */
const begin = computed(() => props.sections.flatMap(({ entries }) => entries).find(({ item, unread }) => item.route || unread || props.actions.unread)?.item.id)

const rowsIn = (): HTMLElement[] => [...root.value?.querySelectorAll<HTMLElement>('[data-row]:not([data-row-head])') ?? []]
// One list for the eye: a row that is settled goes from those that wait to its day, over the headings between them.
useRows(root, { ids: () => props.sections.flatMap(({ key, entries }) => [`head:${key}`, ...entries.map(({ item }) => item.id)]) })
/** On which of the two one goes from row to row: the way there, or the mark. */
let onMarks = false
/**
 * The arrows go from row to row and stay on the same control; Tab goes through all of them. A row that leads nowhere is
 * reached at its mark, and from there it goes on along the ways; one without any control is passed over.
 */
function onKeydown(event: KeyboardEvent): void {
  const rows = rowsIn()
  const at = rows.findIndex((row) => row.contains(event.target as Node))
  if (at < 0) return
  const way = ({ ArrowDown: rows.slice(at + 1), ArrowUp: rows.slice(0, at).reverse(), Home: rows, End: [...rows].reverse() } as Record<string, HTMLElement[]>)[event.key]
  if (!way) return
  event.preventDefault()
  const link = (row: HTMLElement): HTMLElement | undefined => controlsIn(row).find((control) => control.matches('a'))
  if (link(rows[at]!)) onMarks = event.target !== link(rows[at]!)
  const next = way.find((row) => controlsIn(row).length > 0)
  if (next) ((onMarks ? undefined : link(next)) ?? controlsIn(next).at(-1))?.focus()
}

// Settled by somebody else, a row goes from those that wait to its day, and what had the focus is made anew there. One that
// is gone altogether leaves it to the row in its place.
let stood: { id: string; at: number; link: boolean } | undefined
onBeforeUpdate(() => {
  const row = root.value?.contains(document.activeElement) ? document.activeElement!.closest<HTMLElement>('[data-row]') : null
  stood = row ? { id: row.dataset['row']!, at: rowsIn().indexOf(row), link: document.activeElement!.matches('a') } : undefined
})
onUpdated(() => {
  const focused = document.activeElement
  if (!stood || (focused && focused !== document.body && !focused.closest('[inert]'))) return
  const rows = rowsIn()
  const controls = controlsIn(rows.find((row) => row.dataset['row'] === stood!.id) ?? rows[Math.min(stood.at, rows.length - 1)] ?? root.value!)
  ;(controls.find((control) => control.matches('a') === stood!.link) ?? controls[0])?.focus({ preventScroll: true })
})

/** For the one that brought new rows: the first of them takes the focus. */
async function focusRow(at: number): Promise<void> {
  await nextTick()
  const row = rowsIn()[at]
  // One that leads nowhere and was read has nothing to press: the row itself.
  if (row) hold(controlsIn(row)[0] ?? row)
}
defineExpose({ focusRow })
</script>

<template>
  <div ref="root" class="ui-inbox-list" @keydown="onKeydown">
    <template v-if="sections.length > 0">
      <section v-for="section in sections" :key="section.key" :data-waits="section.waits || undefined">
        <h3 :id="`${id}-${section.key}`" class="ui-inbox-list__heading" :data-row="`head:${section.key}`" data-row-head>{{ section.label }}<span v-if="section.waits" class="ui-inbox-list__count">{{ ' ' }}{{ section.entries.length }}</span></h3>
        <ul class="ui-inbox-list__rows" :aria-labelledby="`${id}-${section.key}`">
          <li v-for="entry in section.entries" :key="entry.item.id" class="ui-inbox-list__row" :data-row="entry.item.id" :data-state="entry.unread ? 'unread' : 'read'" :data-link="entry.item.route ? '' : undefined" :data-signed="signed || undefined">
            <InboxRow :entry="entry" :waits="section.waits" :signed="signed" :first="entry.item.id === begin" :actions="actions" @follow="emit('follow', entry.item, $event)" @mark="emit('mark', entry.item, $event)" />
          </li>
        </ul>
      </section>
      <Button v-if="more || growing" variant="ghost" size="sm" class="ui-inbox-list__older" :loading="growing" @click="emit('older')">{{ t('ui.inboxOlder') }}</Button>
    </template>
    <Skeleton v-else-if="loading" class="ui-inbox-list__loading" shape="row" :lead="signs ? 'circle' : 'none'" :count="4" />
    <EmptyState v-else-if="error" kind="failed" class="ui-inbox-list__none" :title="t('ui.inboxFailed')" :description="error"><template #action><Button size="sm" @click="emit('retry')">{{ t('ui.retry') }}</Button></template></EmptyState>
    <EmptyState v-else kind="all-clear" class="ui-inbox-list__none" :title="t('ui.noNotifications')" :description="t('ui.noNotificationsHint')" />
  </div>
</template>

<style scoped>
.ui-inbox-list { position: relative; display: flex; flex-direction: column; gap: var(--ui-space-4); container: ui-inbox / inline-size; }
.ui-inbox-list__heading { padding-inline: var(--ui-space-2); margin-block-end: var(--ui-space-1); color: var(--ui-muted); font-family: inherit; font-size: var(--ui-text-xs); font-weight: var(--ui-weight-medium); letter-spacing: normal; }
[data-waits] > .ui-inbox-list__heading { color: var(--ui-ink); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); }
/* The number on the bell: it says what is counted there. */
.ui-inbox-list__count { color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
.ui-inbox-list__rows { margin: 0; padding: 0; list-style: none; }
.ui-inbox-list__row {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  column-gap: var(--ui-space-2);
  width: 100%;
  padding: var(--ui-space-2);
  border-radius: var(--ui-radius-control);
}
/* On its way to its day it goes over the others. */
.ui-inbox-list__row[data-travels] { z-index: 1; background: var(--ui-raised); }
.ui-inbox-list__row[data-signed] { grid-template-columns: auto minmax(0, 1fr) auto; }
.ui-inbox-list__row[data-state="unread"] :deep(.ui-inbox-row__title) { font-weight: var(--ui-weight-medium); }
.ui-inbox-list__row[data-state="read"] :deep(.ui-inbox-row__title) { color: var(--ui-ink-2); }
.ui-inbox-list__row[data-state="unread"] :deep(.ui-inbox-row__dot) { background: var(--ui-accent); border-color: var(--ui-accent); }
@media (hover: hover) {
  .ui-inbox-list__row[data-link]:hover { background: var(--ui-surface-2); }
  /* A ring on every row that was read is noise: it comes with the pointer or the focus. */
  .ui-inbox-list__row[data-state="read"]:not(:hover, :focus-within) :deep(.ui-inbox-row__dot) { opacity: 0; }
}
/* The mark reaches from the words to the edge of the row, as wide as a finger, and over neither. */
@media (pointer: coarse) {
  .ui-inbox-list__row { column-gap: var(--ui-space-1); }
}
@media (forced-colors: active) {
  .ui-inbox-list__row[data-state="unread"] :deep(.ui-inbox-row__dot) { background: Highlight; forced-color-adjust: none; }
  /* The Button around it has a line of its own there: with nothing in it, it would be an empty box. */
  .ui-inbox-list__row[data-state="read"] :deep(.ui-inbox-row__dot) { opacity: 1 !important; }
}
/* Its word stands on the edge of the rows' words. */
.ui-inbox-list__older { align-self: start; margin-inline-start: calc(-1 * var(--ui-space-1) - var(--ui-border-width)); }
/* The row that just came, where nothing in it can be pressed. */
.ui-inbox-list__row:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: -2px; }
.ui-inbox-list__loading, .ui-inbox-list__none { padding: var(--ui-space-2); }
</style>
