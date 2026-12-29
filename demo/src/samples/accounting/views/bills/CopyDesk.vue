<script setup lang="ts">
// A document that looks like one that is there already. The question is not whether its fields are
// right but whether it is the same, so the other paper stands beside it instead of the fields.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWords } from '../../parts/words'
import type { Bill } from '../../rules/types'
import { billGross } from '../../rules/posting'
import { billState } from '../../state/derived'
import DocumentPages from './DocumentPages.vue'

const props = defineProps<{ bill: Bill; original: Bill }>()
const { t } = useI18n()
const { money, date, came } = useWords()
const other = computed(() => ({ kind: 'bill' as const, id: props.original.id, row: props.original }))
const both = computed(() => [props.bill, props.original])
const facts = computed(() => [
  { name: t('accounting.bills.field.no'), values: both.value.map(({ no }) => no) },
  { name: t('accounting.bills.field.date'), values: both.value.map((bill) => date(bill.date)) },
  { name: t('accounting.bills.field.total'), values: both.value.map((bill) => money(billGross(bill))) },
])
</script>

<template>
  <div class="copy">
    <h3>{{ t('accounting.bills.copy.title') }}</h3>
    <p>{{ t(`accounting.bills.copy.otherState.${billState(original)}`) }}</p>
    <table>
      <thead><tr><td /><th v-for="(bill, index) in both" :key="bill.id" scope="col">{{ t(`accounting.bills.copy.${index === 0 ? 'this' : 'other'}`) }}<span class="came">{{ came(bill, true) }}</span></th></tr></thead>
      <tbody><tr v-for="fact in facts" :key="fact.name"><th scope="row">{{ fact.name }}</th><td v-for="(value, index) in fact.values" :key="index">{{ value }}</td></tr></tbody>
    </table>
    <DocumentPages class="other" :document="other" />
  </div>
</template>

<style scoped>
.copy { display: flex; flex-direction: column; gap: var(--ui-space-3); min-height: 100%; }
.copy h3 { margin: 0; font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
.copy p { margin: 0; color: var(--ui-ink-2); font-size: var(--ui-text-sm); text-wrap: pretty; }
table { inline-size: 100%; border-collapse: collapse; font-size: var(--ui-text-sm); }
th, td { padding: var(--ui-space-1) var(--ui-space-3) var(--ui-space-1) 0; text-align: start; border-block-end: var(--ui-border-width) solid var(--ui-table-rule); }
th { font-weight: var(--ui-weight-normal); color: var(--ui-muted); }
thead th { color: var(--ui-ink); font-weight: var(--ui-weight-medium); }
/* How it came in is what tells two alike papers apart. */
.came { display: block; color: var(--ui-ink-2); font-weight: var(--ui-weight-normal); }
.other { flex: 1; min-block-size: 24rem; border: var(--ui-border-width) solid var(--ui-divider); }
</style>
