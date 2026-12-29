<script setup lang="ts">
// How long each kind is kept, from when that counts, and what it means now: how many there are and when
// the next ones come up. Read only: the company has decided it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Table, { type TableColumn } from '../../../../../ui/Table/Table.vue'
import { formatNumber } from '../../../../../ui/format'
import { company } from '../model/people'
import { retentionClasses } from '../rules/retention'
import { useWords } from '../words'
import type { RetentionData } from '../world'

const props = defineProps<{ data: RetentionData; loading?: boolean; error?: string | undefined }>()
defineEmits<{ retry: [] }>()
const { t, locale } = useI18n()
const words = useWords()
const columns = computed((): TableColumn[] => [
  { key: 'name', label: t('documents.retention.column.kind') },
  { key: 'years', label: t('documents.retention.column.years'), wrap: true, width: '10rem', phone: 'figure' },
  { key: 'starts', label: t('documents.retention.column.starts'), wrap: true, width: '14rem', from: 50, hideOnPhone: true },
  { key: 'filed', label: t('documents.retention.column.filed'), align: 'end', width: '6.5rem', hideOnPhone: true },
  { key: 'next', label: t('documents.retention.column.next'), width: '14rem', from: 40, phone: 'detail' },
])
// Without an answer there is nothing to count: a nought would say that the archive is empty.
const rows = computed(() => (props.loading || props.data.groups.length === 0 ? [] : retentionClasses.map(({ id, years, starts }) => {
  const { filed = 0, next } = props.data.groups.find((group) => group.id === id) ?? {}
  return {
    id, name: t(`documents.retention.class.${id}`), of: t(`documents.retention.of.${id}`),
    years: years === null ? t('documents.retention.inUse') : t('documents.retention.years', { n: years }, years),
    starts: years === null ? '' : t(`documents.retention.starts.${starts}`), counted: years === null ? '' : t(`documents.retention.counted.${starts}`), filed: formatNumber(filed, locale.value),
    next: next ? t('documents.retention.next', { n: next.count, day: words.value.day(next.day) }) : '',
  }
})))
</script>

<template>
  <div class="rules">
    <Table :columns="columns" :rows="rows" row-key="id" :caption="t('documents.retention.tabs.rules')" :loading="loading" :loading-rows="7" :error="error" @retry="$emit('retry')">
      <template #cell-name="{ row }"><span class="kind">{{ row.name }}<span v-if="row.of">{{ row.of }}</span><span v-if="row.counted" class="counted">{{ row.counted }}</span><span class="filed">{{ t('documents.retention.filed', { n: row.filed }) }}</span></span></template>
    </Table>
    <p>{{ t('documents.retention.rulesNote', { company: company.name }) }}</p>
  </div>
</template>

<style scoped>
.rules { display: grid; gap: var(--ui-space-4); }
.rules p { margin: 0; color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.kind { display: grid; font-weight: var(--ui-weight-semibold); }
/* Where the column has no room it stands under the name: a contract counts from another day than a letter. */
.counted, .filed { display: none; }
@container (max-width: 50rem) { .kind > .counted { display: block; } }
@container (max-width: 34rem) { .kind > .filed { display: block; } }
.kind > span { color: var(--ui-ink-2); font-weight: 400; font-size: var(--ui-text-sm); }
</style>
