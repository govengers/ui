<script setup lang="ts">
// LineTotals: what the lines come to: net, one line per rate, the total under a rule.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Sums } from './lines'

const props = defineProps<{
  sums: Sums
  money: (cents: number) => string
  currency: string
  /** There are rates at all: without them one total says it. */
  taxed?: boolean | undefined
  /** Prices hold the tax. */
  gross?: boolean | undefined
  taxLabel?: string | undefined
  /** Somebody just did something that changed the total. */
  changed?: boolean | undefined
}>()

const { t } = useI18n()
const byRate = computed(() => props.sums.taxes.map(({ tax, net, amount }) => {
  const named = `${props.taxLabel ?? t('ui.lineTax')} ${tax.label}`
  // One rate on everything: what it is worked out on stands right above it.
  const name = !props.gross && net === props.sums.net ? named : t(props.gross ? 'ui.linesTaxIn' : 'ui.linesTax', { tax: named, net: props.money(net) })
  return { key: tax.value, name, amount: props.money(amount) }
}))
</script>

<template>
  <dl class="ui-line-totals" :data-gross="gross || undefined">
    <div v-if="taxed && !gross" class="ui-line-totals__part"><dt>{{ t('ui.linesNet') }}</dt><dd><bdi>{{ money(sums.net) }}</bdi></dd></div>
    <div v-for="rate in byRate" :key="rate.key" class="ui-line-totals__part"><dt><bdi>{{ rate.name }}</bdi></dt><dd><bdi>{{ rate.amount }}</bdi></dd></div>
    <div class="ui-line-totals__total"><dt>{{ t('ui.linesTotal') }} <span class="ui-line-totals__currency">{{ currency }}</span></dt><dd><bdi :class="{ 'ui-changed': changed }">{{ money(sums.total) }}</bdi></dd></div>
  </dl>
</template>

<style scoped>
.ui-line-totals { display: flex; flex-direction: column; width: var(--_totals, 20rem); max-width: 100%; margin: 0; font-size: var(--ui-table-text); }
.ui-line-totals > div { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; column-gap: var(--ui-space-5); padding: var(--ui-space-1) var(--_edge, var(--ui-space-2)); }
dt { min-width: 0; }
dd { margin: 0; margin-inline-start: auto; font-family: var(--ui-font-figures); white-space: nowrap; }
.ui-line-totals__part > dt { color: var(--ui-muted); }
.ui-line-totals__total { margin-block-start: var(--ui-space-1); border-block-start: var(--ui-table-total); border-block-end: var(--ui-table-total-end); font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); }
.ui-line-totals > .ui-line-totals__total { padding-block: var(--ui-space-2); }
.ui-line-totals__currency { color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
/* What the total holds already stands under it. */
.ui-line-totals[data-gross] > .ui-line-totals__total { order: -1; }
/* Nothing stands above it to be added up: the edge of the lines is rule enough. */
.ui-line-totals:is([data-gross], :not(:has(> .ui-line-totals__part))) > .ui-line-totals__total { margin-block-start: 0; border-block-start: 0; }
@media print { .ui-line-totals { break-inside: avoid; } }
</style>
