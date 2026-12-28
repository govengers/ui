<script setup lang="ts">
// A document that looks like one that is there already. The question is not whether its fields are
// right but whether it is the same, so the other paper stands beside it instead of the fields.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWords } from '../../parts/words'
import type { Bill } from '../../rules/types'
import { billMarks } from '../../marks'
import { billState } from '../../state/derived'
import DocumentPages from './DocumentPages.vue'

const props = defineProps<{ bill: Bill; original: Bill; came: string }>()
const { t } = useI18n()
const { money, date } = useWords()
const other = computed(() => ({ kind: 'bill' as const, id: props.original.id, row: props.original }))
const facts = computed(() => ([
  ['no', props.bill.no, props.original.no], ['date', date(props.bill.date), date(props.original.date)], ['total', money(props.bill.net + props.bill.vat), money(props.original.net + props.original.vat)],
] as const).map(([key, mine, theirs]) => ({ key, mine, theirs })))
</script>

<template>
  <div class="copy">
    <h3>{{ t('accounting.bills.copy.title') }}</h3>
    <p>{{ t('accounting.bills.copy.text', { how: came }) }} {{ t('accounting.bills.copy.otherState', { state: t(billMarks[billState(original)].word).toLowerCase() }) }}</p>
    <dl><div v-for="fact in facts" :key="fact.key"><dt>{{ t(`accounting.bills.field.${fact.key}`) }}</dt><dd>{{ fact.mine }}</dd><dd>{{ fact.theirs }}</dd></div></dl>
    <DocumentPages class="other" :document="other" />
  </div>
</template>

<style scoped>
.copy { display: flex; flex-direction: column; gap: var(--ui-space-3); min-height: 100%; }
.copy h3 { margin: 0; font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
.copy p { margin: 0; color: var(--ui-ink-2); font-size: var(--ui-text-sm); text-wrap: pretty; }
dl { margin: 0; font-size: var(--ui-text-sm); }
dl > div { display: grid; grid-template-columns: 7rem repeat(2, minmax(0, 1fr)); gap: var(--ui-space-3); padding-block: var(--ui-space-1); border-block-end: var(--ui-border-width) solid var(--ui-table-rule); }
dt { color: var(--ui-muted); }
dd { margin: 0; font-family: var(--ui-font-figures); }
.other { flex: 1; min-block-size: 24rem; border: var(--ui-border-width) solid var(--ui-divider); }
</style>
