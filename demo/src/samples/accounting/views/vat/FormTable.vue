<script setup lang="ts">
// The form itself, line by line. A line opens to the entries that make it up, in the same columns, so
// that one can add them; an entry opens its document. After a correction it says what was sent, what is
// so now, and the difference.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Table, { type TableColumn, type TableKey } from '../../../../../../ui/Table/Table.vue'
import { useEntries } from '../../parts/entries'
import { useWords } from '../../parts/words'
import type { Entry } from '../../rules/types'
import type { Figures } from '../../rules/vat'
import { entries } from '../../state/derived'
import { formRows, type FormRow } from './form'
import FormAmount from './FormAmount.vue'

const props = defineProps<{
  month: string
  figures: Figures
  since: Figures
  /** What the tax office has, when that is something else. */
  sent?: Figures | undefined
  blank: boolean
  loading: boolean
}>()
const emit = defineEmits<{ entry: [id: string] }>()
/** The numbers of the open lines. */
const opened = defineModel<TableKey[]>('opened', { required: true })
const { t } = useI18n()
const { shortDate, monthYear, money, euros } = useWords()
const { title, party, source, link } = useEntries()

const rows = computed(() => formRows({
  entries: props.loading ? [] : entries.value, month: props.month, figures: props.figures, since: props.since, sent: props.sent, blank: props.blank,
  words: { line: ({ name }) => t(`accounting.vat.name.${name}`), entry: (entry) => party(entry) ?? title(entry), sum: t('accounting.vat.sum'), rounded: t('accounting.vat.rounded') },
}))
const columns = computed((): TableColumn[] => [
  { key: 'name', label: t('accounting.vat.form') },
  ...(props.sent
    ? [
        { key: 'sent', label: t('accounting.vat.column.sent'), align: 'end' as const, width: '9rem', hideOnPhone: true },
        { key: 'now', label: t('accounting.vat.column.now'), align: 'end' as const, width: '9rem', phone: 'figure' as const },
        { key: 'difference', label: t('accounting.vat.column.difference'), align: 'end' as const, width: '10rem', hideOnPhone: true },
      ]
    : [{ key: 'base', label: t('accounting.vat.column.base'), align: 'end' as const, width: '9rem', hideOnPhone: true }, { key: 'tax', label: t('accounting.vat.column.tax'), align: 'end' as const, width: '10rem', phone: 'figure' as const }]),
])
/** The number of an invoice says what it is; every other document is named. */
const documentOf = (entry: Entry): string => (entry.source === 'invoice' && !entry.reverses ? entry.of : source(entry))
const result = computed(() => props.figures['83'] ?? 0)

function press({ id, kind, entry, children }: FormRow): void {
  if (entry) emit('entry', entry.id)
  else if (kind === 'line' && children) opened.value = opened.value.includes(id) ? opened.value.filter((other) => other !== id) : [...opened.value, id]
}
</script>

<template>
  <Table
    v-model:opened="opened" class="form" :columns="columns" :rows="rows" row-key="id" one-stop :children="(row) => row.children" :caption="t('accounting.vat.caption', { month: monthYear(month) })"
    :row-attrs="({ kind, children }) => ({ 'data-kind': kind, 'data-still': kind === 'line' && !children ? '' : undefined })" @row-click="press"
  >
    <template #cell-name="{ row }">
      <span class="name">
        <span class="line">{{ row.entry ? shortDate(row.entry.date) : row.line }}</span>
        <span class="text"><span v-if="row.entry && !row.entry.total" class="entry">{{ row.name }} <component :is="link(row.entry) ? RouterLink : 'span'" :to="link(row.entry)" class="document">{{ documentOf(row.entry) }}</component></span><template v-else>{{ row.name }}</template>
          <span v-if="row.sent !== undefined && row.now !== row.sent" class="base">{{ t('accounting.vat.column.was', { amount: money(row.sent), difference: money((row.now ?? 0) - row.sent, { signed: true }) }) }}</span>
          <span v-if="row.whole" class="base" data-always>{{ t('accounting.vat.column.baseOnly', { field: row.box ?? '' }) }}</span>
          <span v-if="row.bases" class="base" data-always>{{ t('accounting.vat.column.base2', { field: row.bases.box ?? '', sent: euros(row.bases.sent), now: euros(row.bases.now) }) }}</span>
          <span v-if="!sent && (row.base || row.boxes?.base)" class="base">{{ [loading || !row.base ? '' : t('accounting.vat.column.on', { amount: row.kind === 'line' ? euros(row.base) : money(row.base) }), row.boxes?.base ? t('accounting.vat.field', { field: row.boxes.base }) : ''].filter(Boolean).join(', ') }}</span>
        </span>
      </span>
    </template>
    <template #cell-base="{ row }"><FormAmount v-if="row.base !== undefined" :field="row.boxes?.base" :amount="row.base === 0 && row.kind === 'line' && !loading ? undefined : row.base" :whole="row.kind === 'line'" :since="row.before?.base" :loading="loading" /></template>
    <template #cell-tax="{ row }"><FormAmount v-if="row.tax !== undefined" :field="row.boxes?.tax" :amount="row.tax === 0 && row.kind === 'line' && !loading ? undefined : row.tax" :since="row.before?.tax" :loading="loading" /></template>
    <template #cell-sent="{ row }"><FormAmount v-if="row.sent !== undefined" :field="row.box" :amount="row.sent" :whole="row.whole" /></template>
    <template #cell-now="{ row }"><FormAmount :amount="row.now ?? row.tax ?? row.base" :whole="row.whole" /></template>
    <template #cell-difference="{ row }"><FormAmount v-if="row.sent !== undefined && row.now !== row.sent" :amount="(row.now ?? 0) - row.sent" :whole="row.whole" signed /></template>

    <template #total-name><span class="name"><span class="line">50</span><span class="text">{{ t(`accounting.vat.lead.${result < 0 ? 'back' : 'pay'}`) }}<span v-if="sent" class="base">{{ t('accounting.vat.column.was', { amount: money(sent['83'] ?? 0), difference: money(result - (sent['83'] ?? 0), { signed: true }) }) }}</span></span></span></template>
    <!-- Empty, so that the column stays one down to the last line. -->
    <template v-if="!sent" #total-base />
    <template #total-tax><FormAmount field="83" :amount="result" :since="since['83']" :loading="loading" /></template>
    <template #total-sent><FormAmount field="83" :amount="sent?.['83']" /></template>
    <template #total-now><FormAmount :amount="result" /></template>
    <template #total-difference><FormAmount :amount="result - (sent?.['83'] ?? 0)" signed /></template>
  </Table>
</template>

<style scoped>
.name { display: flex; align-items: baseline; gap: var(--ui-space-3); min-width: 0; white-space: normal; }
/* The number of the line as the form prints it, under each other whatever its length. */
.line { flex: none; min-width: 2rem; color: var(--ui-muted); font-weight: var(--ui-weight-normal); font-variant-numeric: tabular-nums; }
.text { min-width: 0; text-wrap: pretty; }
/* The document goes under the name as a whole where both have no room beside each other. */
.entry { display: flex; flex-wrap: wrap; column-gap: var(--ui-space-3); }
.document { color: var(--ui-muted); text-decoration-color: var(--ui-border-strong); }
/* A phone has one column of figures: the others stand under the name they belong to. */
.base { display: none; color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
/* All tax under a line, before what is taken off it. */
.form :deep(tr:has(+ [data-kind="sum"])) { --ui-table-rule: var(--ui-ink); }
.form :deep([data-kind="sum"] > *) { font-weight: var(--ui-weight-semibold); }
.base[data-always] { display: block; }
@container (max-width: 34rem) {
  .base { display: block; }
}
.form :deep(:is([data-kind="sum"], [data-kind="rounded"], [data-still])) { cursor: default; }
.form :deep([data-kind="rounded"]) { color: var(--ui-muted); }
/* The line leads, its entries step back. */
.form :deep(:is([data-kind="entry"], [data-kind="rounded"]) > th) { font-weight: var(--ui-weight-normal); }
</style>
