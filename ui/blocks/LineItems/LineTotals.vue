<script setup lang="ts">
// LineTotals: what the lines come to: net, one line per rate, the total under a rule.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../Icon/Icon.vue'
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
  /** How many lines have no amount yet, and how many no rate that is known. */
  open?: number | undefined
  untaxed?: number | undefined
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
  <div class="ui-line-totals" :data-gross="gross || undefined">
    <dl>
      <div v-if="taxed && !gross" class="ui-line-totals__part"><dt>{{ t('ui.linesNet') }}</dt><dd><bdi>{{ money(sums.net) }}</bdi></dd></div>
      <div v-for="rate in byRate" :key="rate.key" class="ui-line-totals__part"><dt><bdi>{{ rate.name }}</bdi></dt><dd><bdi>{{ rate.amount }}</bdi></dd></div>
      <div class="ui-line-totals__total"><dt>{{ t('ui.linesTotal') }} <span class="ui-line-totals__currency">{{ currency }}</span></dt><dd><bdi :class="{ 'ui-changed': changed }">{{ money(sums.total) }}</bdi></dd></div>
    </dl>
    <!-- A total that looks final and is not is the most expensive kind of silence. -->
    <p v-if="open" class="ui-line-totals__missing"><Icon name="triangle-exclamation-point" size="sm" />{{ t('ui.linesOpen', { n: open }, open) }}</p>
    <p v-if="untaxed" class="ui-line-totals__missing"><Icon name="triangle-exclamation-point" size="sm" />{{ t('ui.linesUntaxed', { n: untaxed, tax: taxLabel ?? t('ui.lineTax') }, untaxed) }}</p>
  </div>
</template>

<style scoped>
.ui-line-totals { width: var(--_totals, 20rem); max-width: 100%; font-size: var(--ui-table-text); }
dl { display: flex; flex-direction: column; margin: 0; }
dl > div { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; column-gap: var(--ui-space-5); padding-block: var(--ui-space-1); padding-inline: var(--_edge, var(--ui-space-2)); }
dt { min-width: 0; }
dd { margin: 0; margin-inline-start: auto; font-family: var(--ui-font-figures); white-space: nowrap; }
.ui-line-totals__part > dt { color: var(--ui-muted); }
.ui-line-totals__total { margin-block-start: var(--ui-space-1); border-block-start: var(--ui-table-total); border-block-end: var(--ui-table-total-end); font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); }
dl > .ui-line-totals__total { padding-block: var(--ui-space-2); }
.ui-line-totals__currency { color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
/* What the total holds already stands under it. */
.ui-line-totals[data-gross] .ui-line-totals__total { order: -1; }
/* Nothing stands above it to be added up: the edge of the lines is rule enough. */
.ui-line-totals:is([data-gross], :not(:has(.ui-line-totals__part))) .ui-line-totals__total { margin-block-start: 0; border-block-start: 0; }
.ui-line-totals__missing { display: flex; align-items: flex-start; gap: var(--ui-space-1); margin: 0; padding-block-start: var(--ui-space-2); padding-inline: var(--_edge, var(--ui-space-2)); color: var(--ui-warning-ink); }
.ui-line-totals__missing > .ui-icon { flex: none; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); }
@media print { .ui-line-totals { break-inside: avoid; } }
</style>
