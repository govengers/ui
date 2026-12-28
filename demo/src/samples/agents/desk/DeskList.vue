<script setup lang="ts">
// The list of the Desk: your turn, working, finished. A row that is answered travels to its new group;
// a new one waits behind "1 new" while somebody is in the list.
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import type { Id } from '../model'
import type { DeskRow } from '../rules/desk'
import { useStore } from '../store'
import DeskLine from './DeskLine.vue'
import type { DeskChoice } from './useDesk'

/** `beside`: the request stands next to the list, so choosing a row is no step to go back to. */
const props = defineProps<{ choice: DeskChoice; beside: boolean }>()
/** Beside the request the list is one stop for Tab, the arrow keys go through it. */
const emit = defineEmits<{ step: [by: 1 | -1] }>()
const { t } = useI18n()
const { desk, chosen, to } = props.choice
const { now } = useStore()

/** Since when the pointer is in the list. What comes after that would push the row about to be pressed, so it waits. */
const since = ref<number | null>(null)
const fresh = computed(() => desk.value.yours.filter((row) => since.value !== null && (row.request?.askedAt ?? 0) > since.value))
const look = (): void => { since.value = now() }

type Group = 'yours' | 'working' | 'finished'
type Item = { key: string; group: Group; count: number } | { key: string; group: Group; row: DeskRow }
/** One flat list, so that a row can travel from group to group: it keeps the key of its run. */
const items = computed<Item[]>(() => {
  const runs = new Set<Id>()
  return (['yours', 'working', 'finished'] as const).flatMap((group): Item[] => {
    const rows = desk.value[group].filter((row) => group !== 'yours' || !fresh.value.includes(row))
    if (rows.length === 0 && group !== 'yours') return []
    return [{ key: group, group, count: desk.value[group].length }, ...rows.map((row): Item => {
      const key = runs.has(row.run.id) ? row.id : row.run.id
      runs.add(row.run.id)
      return { key, group, row }
    })]
  })
})

const list = useTemplateRef<HTMLElement>('list')
/** Puts the focus on a row, after a decision or a key. */
async function focus(id: Id): Promise<void> {
  await nextTick()
  const row = list.value?.querySelector<HTMLElement>(`[data-item="${CSS.escape(id)}"]`)
  row?.focus({ preventScroll: true })
  row?.scrollIntoView({ block: 'nearest' })
}
defineExpose({ focus })
</script>

<template>
  <nav ref="list" class="list" :aria-label="t('agents.nav.desk')" @keydown.down.prevent="emit('step', 1)" @keydown.up.prevent="emit('step', -1)" @pointerenter="look" @pointerleave="since = null">
    <TransitionGroup name="ui-list">
      <template v-for="item in items" :key="item.key">
        <h2 v-if="'count' in item" :data-group="item.group">
          {{ t(`agents.desk.groups.${item.group}`) }}<span class="count">{{ item.count }}</span>
          <Button v-if="item.group === 'yours' && fresh.length > 0" size="sm" variant="ghost" @click="look">{{ t('agents.desk.new', { n: fresh.length }, fresh.length) }}</Button>
        </h2>
        <RouterLink v-else class="row" :to="to(item.row.id)" :data-item="item.row.id" :aria-current="chosen?.id === item.row.id ? 'true' : undefined" :tabindex="beside && chosen?.id !== item.row.id ? -1 : undefined" :replace="beside">
          <DeskLine :row="item.row" :group="item.group" />
        </RouterLink>
      </template>
    </TransitionGroup>
  </nav>
</template>

<style scoped>
.list { position: relative; padding-block-end: var(--ui-space-4); }
h2 { position: sticky; inset-block-start: 0; z-index: 1; margin: 0; padding: var(--ui-space-4) var(--ui-space-4) var(--ui-space-1); display: flex; align-items: center; gap: var(--ui-space-2); background: var(--ui-bg); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); }
.count { color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
h2 .ui-button { margin-inline-start: auto; }
/* A ground of its own: a row on its way to another group covers the ones it passes. */
.row { background: var(--ui-bg); display: block; inline-size: 100%; padding: var(--ui-space-2) var(--ui-space-4); color: inherit; text-decoration: none; }
@media (hover: hover) { .row:hover { background: var(--ui-surface-2); } }
.row[aria-current] { background: var(--ui-selected-page); color: var(--ui-on-selected); }
.row:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: -2px; }
@media (pointer: coarse) { .row { padding-block: var(--ui-space-3); } }
</style>
