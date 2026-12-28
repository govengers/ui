<script setup lang="ts">
// One document that waits: its page in small, what it is and from whom, and the one thing that
// decides when it is dealt with.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Icon from '../../../../../ui/Icon/Icon.vue'
import PageThumb from '../parts/PageThumb.vue'
import { useWords } from '../words'
import type { DeskItem } from '../world'
import { addressOf } from './address'

const props = defineProps<{ item: DeskItem; current: boolean; /** The pile is a page of its own: the way back leads to it. */ alone?: boolean }>()
const { t } = useI18n()
const words = useWords()

const line = computed<{ text: string; tone?: 'warning' | 'danger' }>(() => {
  const { document, route, task } = props.item
  if (task === 'approve') return { text: words.value.due(route!.due), ...(route!.overdue ? { tone: 'danger' } : {}) }
  if (document.state === 'reading') return { text: t('documents.desk.row.reading') }
  if (document.duplicateOf) return { text: t('documents.desk.row.duplicate'), tone: 'warning' }
  if (document.type === null) return { text: t('documents.desk.row.unknown'), tone: 'warning' }
  const unsure = document.fields.filter((field) => field.unsure !== undefined).length
  return unsure > 0 ? { text: t('documents.desk.row.unsure', { n: unsure }, unsure), tone: 'warning' } : { text: words.value.since(document.arrivedAt) }
})
</script>

<template>
  <RouterLink :to="addressOf($route, { doc: item.document.id })" :replace="!alone" class="row" :aria-current="current || undefined">
    <PageThumb :document="item.document" class="picture" />
    <span class="words">
      <span class="title">{{ item.document.title }}</span>
      <span class="from"><span>{{ item.document.from || t(`documents.words.source.${item.document.source}`) }}</span><span v-if="item.document.amount !== null" class="amount">{{ words.money(item.document.amount) }}</span></span>
      <span class="line" :data-tone="line.tone"><Icon v-if="line.tone" :name="line.tone === 'danger' ? 'clock' : 'triangle-alert'" />{{ line.text }}</span>
    </span>
  </RouterLink>
</template>

<style scoped>
.row { display: grid; grid-template-columns: 2.5rem minmax(0, 1fr); gap: var(--ui-space-3); align-items: start; padding: var(--ui-space-2) var(--ui-space-3); border-radius: var(--ui-radius-control); color: var(--ui-ink); text-decoration: none; transition: background-color var(--ui-duration-fast) var(--ui-ease-out); }
@media (hover: hover) { .row:hover { background: var(--ui-surface-2); } }
.row[aria-current] { background: var(--ui-selected); }
.words { display: grid; gap: 1px; min-inline-size: 0; font-size: var(--ui-text-sm); }
.title { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; font-weight: 600; line-height: 1.3; text-wrap: balance; }
.from { display: flex; justify-content: space-between; gap: var(--ui-space-2); color: var(--ui-ink-2); }
.from > :first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.amount { font-variant-numeric: tabular-nums; }
.line { display: flex; align-items: center; gap: var(--ui-space-1); color: var(--ui-muted); }
.row[aria-current] .line:not([data-tone]) { color: var(--ui-ink-2); }
.line[data-tone="warning"] { color: var(--ui-warning); }
.line[data-tone="danger"] { color: var(--ui-danger); }
</style>
