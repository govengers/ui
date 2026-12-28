<script setup lang="ts">
// The proof: one record for each destruction, with its page.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Table, { type TableColumn, type TableKey } from '../../../../../ui/Table/Table.vue'
import DocumentCell from '../parts/DocumentCell.vue'
import { useWords } from '../words'
import type { RetentionData } from '../world'

defineProps<{ data: RetentionData; loading?: boolean; error?: string | undefined }>()
defineEmits<{ retry: [] }>()
const open = defineModel<TableKey | null>('open', { required: true })
const { t } = useI18n()
const words = useWords()
const columns = computed((): TableColumn[] => [
  { key: 'title', label: t('documents.retention.column.document') },
  { key: 'date', label: t('documents.retention.column.destroyed'), figures: true, width: '9rem', phone: 'figure' },
  { key: 'by', label: t('documents.retention.column.by'), width: '11rem', from: 46 },
  { key: 'keepUntil', label: t('documents.retention.column.until'), figures: true, width: '9rem', from: 56 },
])
</script>

<template>
  <Table :current="open ?? undefined" :columns="columns" :rows="data.records" row-key="id" :caption="t('documents.retention.tabs.records')" one-stop :loading="loading" :loading-rows="2" :error="error" @update:current="open = $event ?? null" @row-click="open = $event.id" @retry="$emit('retry')">
    <template #cell-title="{ row }"><DocumentCell :page="row" :title="row.title" :note="t('documents.retention.documents', { n: row.destroyed }, row.destroyed)" /></template>
    <template #cell-date="{ row }">{{ row.date && words.day(row.date) }}</template>
    <template #cell-keepUntil="{ row }">{{ row.keepUntil && words.day(row.keepUntil) }}</template>
    <template #empty><EmptyState kind="all-clear" :title="t('documents.retention.noRecords')" /></template>
  </Table>
</template>
