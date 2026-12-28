<script setup lang="ts" generic="Item extends NotificationLike">
// The rows of the inbox: what waits for the person on top, the others by day, and what stands there
// while they load, when they cannot be read and when there are none.
import { computed, nextTick, useId, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../Banner/Banner.vue'
import Button from '../../Button/Button.vue'
import EmptyState from '../../EmptyState/EmptyState.vue'
import Skeleton from '../../Skeleton/Skeleton.vue'
import { controlsIn } from '../../focus'
import type { InboxSection, NotificationLike } from './inbox'
import InboxRow from './InboxRow.vue'

const props = defineProps<{
  sections: readonly InboxSection<Item>[]
  loading?: boolean | undefined
  /** Why the rows could not be read. */
  error?: string | undefined
  /** Why a mark did not go through. */
  failure?: string | undefined
  /** There are older ones. */
  more?: boolean | undefined
  /** They are on their way. */
  growing?: boolean | undefined
  actions: { read: string; unread?: string | undefined }
}>()
const emit = defineEmits<{ follow: [item: Item, event: MouseEvent]; mark: [item: Item, read: boolean]; older: []; retry: [] }>()
defineSlots<{ end?: () => unknown }>()

const { t } = useI18n()
const id = useId()
const root = useTemplateRef<HTMLElement>('root')
const signed = computed(() => props.sections.some(({ entries }) => entries.some(({ signs }) => signs)))

const rowsIn = (): HTMLElement[] => [...root.value?.querySelectorAll<HTMLElement>('[data-row]:not([inert])') ?? []]
/** The arrows go from row to row and stay on the same control; Tab goes through all of them. */
function onKeydown(event: KeyboardEvent): void {
  const step = ({ ArrowDown: 1, ArrowUp: -1 } as Record<string, number>)[event.key]
  const rows = rowsIn()
  const at = rows.findIndex((row) => row.contains(event.target as Node))
  if (at < 0 || (step === undefined && event.key !== 'Home' && event.key !== 'End')) return
  event.preventDefault()
  const next = step !== undefined ? rows[at + step] : event.key === 'Home' ? rows[0] : rows.at(-1)
  if (!next) return
  const nth = controlsIn(rows[at]!).indexOf(event.target as HTMLElement)
  controlsIn(next)[Math.min(nth, controlsIn(next).length - 1)]?.focus()
}

/** For the one that brought new rows: the first of them takes the focus. */
async function focusRow(at: number): Promise<void> {
  await nextTick()
  const row = rowsIn()[at]
  if (row) controlsIn(row)[0]?.focus()
}
defineExpose({ focusRow })
</script>

<template>
  <div ref="root" class="ui-inbox-list" @keydown="onKeydown">
    <Banner v-if="failure" variant="danger">{{ failure }}</Banner>
    <template v-if="sections.length > 0">
      <Banner v-if="error" variant="danger">{{ error }}<template #action><Button size="sm" @click="emit('retry')">{{ t('ui.retry') }}</Button></template></Banner>
      <section v-for="(section, nth) in sections" :key="section.key" :data-waits="section.waits || undefined">
        <h3 :id="`${id}-${section.key}`" class="ui-inbox-list__heading">{{ section.label }}</h3>
        <TransitionGroup tag="ul" name="ui-list" class="ui-inbox-list__rows" :aria-labelledby="`${id}-${section.key}`" @before-leave="(row) => row.setAttribute('inert', '')">
          <li v-for="(entry, index) in section.entries" :key="entry.item.id" class="ui-inbox-list__row" data-row :data-state="entry.unread ? 'unread' : 'read'" :data-link="entry.item.route ? '' : undefined" :data-signed="signed || undefined">
            <InboxRow :entry="entry" :waits="section.waits" :signed="signed" :first="nth === 0 && index === 0" :actions="actions" @follow="emit('follow', entry.item, $event)" @mark="emit('mark', entry.item, $event)" />
          </li>
        </TransitionGroup>
      </section>
      <div v-if="more || $slots.end" class="ui-inbox-list__end">
        <Button v-if="more || growing" variant="ghost" size="sm" :loading="growing" @click="emit('older')">{{ t('ui.inboxOlder') }}</Button>
        <slot name="end" />
      </div>
    </template>
    <Skeleton v-else-if="loading" class="ui-inbox-list__loading" shape="row" :count="4" />
    <EmptyState v-else-if="error" kind="failed" class="ui-inbox-list__none" :description="error"><template #action><Button size="sm" @click="emit('retry')">{{ t('ui.retry') }}</Button></template></EmptyState>
    <EmptyState v-else kind="all-clear" class="ui-inbox-list__none" :title="t('ui.noNotifications')" :description="t('ui.noNotificationsHint')" />
  </div>
</template>

<style scoped>
.ui-inbox-list { display: flex; flex-direction: column; gap: var(--ui-space-4); }
.ui-inbox-list__heading { padding-inline: var(--ui-space-2); margin-block-end: var(--ui-space-1); color: var(--ui-muted); font-family: inherit; font-size: var(--ui-text-xs); font-weight: var(--ui-weight-medium); letter-spacing: normal; }
[data-waits] > .ui-inbox-list__heading { color: var(--ui-ink); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); }
.ui-inbox-list__rows { position: relative; display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none; }
.ui-inbox-list__row {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  column-gap: var(--ui-space-2);
  width: 100%;
  padding: var(--ui-space-2);
  border-radius: var(--ui-radius-control);
}
.ui-inbox-list__row[data-signed] { grid-template-columns: auto minmax(0, 1fr) auto; }
.ui-inbox-list__row[data-state="unread"] :deep(.ui-inbox-row__title) { font-weight: var(--ui-weight-medium); }
.ui-inbox-list__row[data-state="read"] :deep(.ui-inbox-row__title) { color: var(--ui-ink-2); }
.ui-inbox-list__row[data-state="unread"] :deep(.ui-inbox-row__dot) { background: var(--ui-accent); border-color: var(--ui-accent); }
@media (hover: hover) {
  .ui-inbox-list__row[data-link]:hover { background: var(--ui-surface-2); }
  /* A ring on every row that was read is noise: it comes with the pointer or the focus. */
  .ui-inbox-list__row[data-state="read"]:not(:hover, :focus-within) :deep(.ui-inbox-row__dot) { opacity: 0; }
}
@media (forced-colors: active) {
  .ui-inbox-list__row[data-state="unread"] :deep(.ui-inbox-row__dot) { background: Highlight; forced-color-adjust: none; }
}
.ui-inbox-list__end { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
.ui-inbox-list__loading, .ui-inbox-list__none { padding: var(--ui-space-2); }
</style>
