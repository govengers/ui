<script setup lang="ts">
// What happened to an invoice, a day per line: issued, sent, reminded, paid, cancelled. Most of it knows
// only its day; Activity would write a time beside each.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useWords } from '../../parts/words'
import type { Invoice } from '../../rules/types'
import { invoiceLink, linkTo } from '../../routes'
import { historyOf, type Happened } from '../../state/history'

const props = defineProps<{ invoice: Invoice }>()
const { t } = useI18n()
const { money, date, time, person } = useWords()
const history = computed(() => historyOf(props.invoice))
const says = (each: Happened): string => t(`accounting.invoices.happened.${each.what}`, {
  ...(each.what === 'reminded' ? { level: each.level } : {}), ...(each.what === 'paid' || each.what === 'discount' ? { amount: money(each.amount) } : {}), ...(each.what === 'cancelled' ? { number: each.with } : {}),
})
</script>

<template>
  <section v-if="history.length > 0">
    <h3>{{ t('accounting.invoices.detail.history') }}</h3>
    <ol>
      <li v-for="(each, index) in history" :key="index">
        <span class="day">{{ date(each.on) }}{{ each.at && ` ${time(each.at)}` }}</span>
        <span>
          <RouterLink v-if="each.what === 'cancelled'" :to="invoiceLink(each.with)!">{{ says(each) }}</RouterLink><template v-else>{{ says(each) }}</template><template v-if="each.what === 'paid' && each.from">, <RouterLink :to="linkTo('bank', undefined, { tab: 'placed', line: each.from })!">{{ t('accounting.invoices.happened.fromBank') }}</RouterLink></template><template v-if="each.by">, {{ person(each.by) }}</template>
        </span>
      </li>
    </ol>
  </section>
</template>

<style scoped>
h3 { margin: 0 0 var(--ui-space-2); font-family: var(--ui-font-sans); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); }
ol { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--ui-space-1); font-size: var(--ui-text-sm); }
li { display: grid; grid-template-columns: max-content minmax(0, 1fr); column-gap: var(--ui-space-4); overflow-wrap: anywhere; }
@supports (grid-template-columns: subgrid) { ol { grid-template-columns: max-content minmax(0, 1fr); } li { grid-column: 1 / -1; grid-template-columns: subgrid; } }
.day { color: var(--ui-muted); font-variant-numeric: tabular-nums; }
</style>
