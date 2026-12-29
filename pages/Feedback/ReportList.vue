<script setup lang="ts">
// The reports of a view in rows of two lines: what was said, who said it and where, how bad it is. What is
// planned stands in groups, the most important first.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
// In a project: import type { Feedback } from '@/api/api'
import type { Feedback } from '@/fake/api'
import { pathOf } from '../../ui/blocks/FeedbackCapture/describe'
import Button from '../../ui/Button/Button.vue'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Input from '../../ui/Input/Input.vue'
import ItemList from '../../ui/ItemList/ItemList.vue'
import type { ItemGroup, ListItem } from '../../ui/ItemList/items'
import Select from '../../ui/Select/Select.vue'
import { formatAge } from '../../ui/format'
import { useNow } from '../../ui/now'
import { useShortcuts } from '../../ui/shortcuts'
import { errorText } from '../../ui/submit'
import { isUrgent, kindOf, kinds, priorities } from './reports'
import type { Reports } from './useReports'

const props = defineProps<{ reports: Reports; /** Nothing stands beside it. */ single: boolean }>()
const { t, locale } = useI18n({ useScope: 'global' })
const now = useNow()
const { view, kind, typed, narrowed, list, open, show, clear, countOf } = props.reports

type Row = ListItem & { kind: string; priority: number }
function rowOf(report: Feedback): Row {
  const status = view.value === 'all' && report.status !== 'new' ? t(`feedback.views.${report.status}`) : undefined
  const severity = report.severity === null ? undefined : t(`feedback.severity.${report.severity}`)
  return {
    id: report.id, title: report.text.replace(/\s+/g, ' '), end: formatAge(report.createdAt, locale.value, now.value),
    text: [report.createdByName || t('feedback.nobody'), report.about ?? (report.page && pathOf(report.page))].filter(Boolean).join(', '),
    note: status ?? severity, tone: status === undefined && isUrgent(report) ? 'danger' : undefined,
    icon: kindOf[report.type].icon, kind: t(kindOf[report.type].word), priority: report.priority,
  }
}
const rows = computed(() => list.items.value.map(rowOf))
const groups = computed(() => (view.value === 'planned' ? priorities.map((priority): ItemGroup<Row> => ({ id: String(priority), label: t(`feedback.priority.${priority}`), items: rows.value.filter((row) => row.priority === priority), ...(list.hasMore.value ? { count: false } : {}) })) : undefined))
const current = computed({ get: () => open.value ?? null, set: (id) => { if (!props.single) show(id ?? undefined) } })
const more = computed(() => Math.max(0, (list.total.value ?? 0) - rows.value.length))

const box = useTemplateRef<InstanceType<typeof Input>>('box')
const itemList = useTemplateRef<{ next(): string | undefined; focus(id?: string): void }>('itemList')
useShortcuts(() => t('feedback.title'), () => [{ keys: '/', label: t('feedback.keys.search'), run: () => box.value?.focus() }])
defineExpose({
  /** Goes on to the next one, before the open one leaves the view. */
  next: () => itemList.value?.next(),
  focus: (id: string) => itemList.value?.focus(id),
})
</script>

<template>
  <div class="find">
    <Input ref="box" v-model="typed" type="search" name="search" size="sm" class="search" :aria-label="t('feedback.search')" :placeholder="t('ui.search')" />
    <Select v-model="kind" name="kind" size="sm" class="kind" :aria-label="t('ui.feedbackType')" :options="kinds.map((value) => ({ value, label: t(kindOf[value].word) }))" :none="t('feedback.allKinds')" :placeholder="t('feedback.allKinds')" />
  </div>
  <p class="ui-visually-hidden" role="status">{{ narrowed && !list.stale.value && list.total.value !== undefined ? t('ui.resultCount', { n: list.total.value }, list.total.value) : '' }}</p>
  <ItemList ref="itemList" v-model="current" :label="t('feedback.title')" :items="rows" :groups="groups" :of="`${view} ${kind} ${typed}`" :follow="!single" :loading="list.loading.value" :loading-rows="countOf(view) || 6" :level="2"
    :error="list.error.value && errorText(list.error.value, t)" @retry="list.retry()" @open="({ id }) => show(id)">
    <template #text="{ item }"><span class="ui-visually-hidden">{{ item.kind }}, </span>{{ item.text }}</template>
    <template #empty>
      <EmptyState v-if="narrowed" :query="typed.trim()" :filters="kind === null ? [] : [t(kindOf[kind].word)]"><template #action><Button size="sm" @click="clear">{{ t('feedback.clear') }}</Button></template></EmptyState>
      <EmptyState v-else kind="all-clear" :title="t(`feedback.empty.${view}`)" :description="t(`feedback.empty.${view}Text`)" />
    </template>
  </ItemList>
  <Button v-if="list.hasMore.value && more > 0" variant="ghost" size="sm" block class="more" :loading="list.stale.value" @click="list.loadMore()">{{ t('ui.showMore', { n: Math.min(more, 50) }) }}</Button>
</template>

<style scoped>
/* As high as the head of the pane beside it, and it stays like that one. */
.find { position: sticky; inset-block-start: 0; z-index: calc(var(--ui-z-sticky) + 1); display: flex; align-items: center; gap: var(--ui-space-2); min-block-size: var(--ui-pane-head-h); padding: var(--ui-space-2) var(--ui-page-p); border-block-end: var(--ui-border-width) solid var(--ui-divider); background: var(--_pane-ground); }
.search { flex: 1 1 8rem; min-inline-size: 0; }
.kind { flex: 0 1 9rem; min-inline-size: 0; }
.more { margin-block: var(--ui-space-2); }
</style>
