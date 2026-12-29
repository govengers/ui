<script setup lang="ts">
// What stays although its time may be over: why, who said so, since when. One Button ends it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Table, { type TableColumn, type TableKey } from '../../../../../ui/Table/Table.vue'
import { dayOf } from '../model/time'
import DocumentCell from '../parts/DocumentCell.vue'
import { useWords } from '../words'
import type { RetentionData, ShownDocument } from '../world'

defineProps<{ data: RetentionData; loading?: boolean; error?: string | undefined }>()
const emit = defineEmits<{ release: [document: ShownDocument]; retry: [] }>()
const open = defineModel<TableKey | null>('open', { required: true })
const { t } = useI18n()
const words = useWords()
const columns = computed((): TableColumn[] => [
  { key: 'title', label: t('documents.retention.column.document') },
  { key: 'reason', label: t('documents.retention.column.reason'), wrap: true, width: '30%', hideOnPhone: true },
  { key: 'since', label: t('documents.retention.column.since'), width: '9.5rem', from: 48 },
  { key: 'keepUntil', label: t('documents.retention.column.until'), figures: true, width: '8rem', from: 64 },
])
</script>

<template>
  <Table :current="open ?? undefined" :columns="columns" :rows="data.onHold" row-key="id" :caption="t('documents.retention.tabs.hold')" one-stop :loading="loading" :loading-rows="2" :error="error" @update:current="open = $event ?? null" @row-click="open = $event.id" @retry="emit('retry')">
    <template #cell-title="{ row }"><DocumentCell :page="row" :title="row.title" :note="row.from"><span class="why">{{ row.hold!.reason }}</span></DocumentCell></template>
    <template #cell-reason="{ row }">{{ row.hold!.reason }}</template>
    <template #cell-since="{ row }"><span class="since">{{ words.day(dayOf(row.hold!.at)) }}<span>{{ words.person(row.heldBy) }}</span></span></template>
    <template #cell-keepUntil="{ row }">{{ row.keepUntil && words.day(row.keepUntil) }}</template>
    <template #actions="{ row }"><Button size="sm" variant="ghost" data-action="releaseHold" :aria-label="t('documents.retention.keep.release', { title: row.title })" @click="emit('release', row)">{{ t('documents.retention.release') }}</Button></template>
    <template #empty><EmptyState kind="all-clear" :title="t('documents.retention.noHold')" :description="t('documents.retention.noHoldText')" /></template>
  </Table>
</template>

<style scoped>
/* In the two lines of a phone it stands under the name, not under the page. */
.why { display: none; color: var(--ui-ink-2); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); white-space: normal; }
@container (max-width: 34rem) { .why { display: block; } }
.since { display: grid; }
.since > span { color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
</style>
