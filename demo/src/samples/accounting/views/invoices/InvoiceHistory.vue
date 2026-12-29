<script setup lang="ts">
// What happened to an invoice, a day per line: issued, sent, reminded, paid, cancelled. Most of it knows
// only its day; Activity would write a time beside each. A reminder shows what it said: that is what
// somebody asks who has the customer on the telephone.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Popover from '../../../../../../ui/Popover/Popover.vue'
import { useWords } from '../../parts/words'
import type { Invoice } from '../../rules/types'
import { placeOf } from '../../parts/places'
import { historyOf, type Happened } from '../../state/history'
import { useLetters } from './letter'

const props = defineProps<{ invoice: Invoice }>()
const { t } = useI18n()
const { money, date, time, person } = useWords()
const { letterOf } = useLetters()
const history = computed(() => historyOf(props.invoice))
const says = (each: Happened): string => 'mail' in each && each.mail ? t(`accounting.invoices.happened.${each.what}To`, { mail: each.mail }) : t(`accounting.invoices.happened.${each.what}`, {
  ...(each.what === 'reminded' ? { level: each.level } : {}), ...(each.what === 'paid' || each.what === 'discount' ? { amount: money(each.amount) } : {}), ...(each.what === 'cancelled' ? { number: each.with } : {}),
})
</script>

<template>
  <section v-if="history.length > 0">
    <h3>{{ t('accounting.invoices.detail.history') }}</h3>
    <ol>
      <li v-for="(each, index) in history" :key="index">
        <span class="day">{{ date(each.on) }}{{ each.at && ` ${time(each.at)}` }}</span>
        <Popover v-if="each.what === 'reminded'" :title="t('accounting.invoices.letter.sent', { level: each.level, date: date(each.on) })">
          <template #trigger="{ expanded, toggle }"><button type="button" class="said" v-bind="expanded" @click="toggle">{{ says(each) }}</button></template>
          <p class="letter">{{ letterOf(invoice, each.on) }}</p>
        </Popover>
        <span v-else>
          <RouterLink v-if="each.what === 'cancelled'" :to="placeOf.invoices(each.with)">{{ says(each) }}</RouterLink><template v-else>{{ says(each) }}</template><template v-if="each.what === 'paid' && each.from">, <RouterLink :to="placeOf.lines(each.from)">{{ t('accounting.invoices.happened.fromBank') }}</RouterLink></template><template v-if="each.by">, {{ person(each.by) }}</template>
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
.said { all: unset; justify-self: start; position: relative; cursor: pointer; color: var(--ui-link); text-decoration: underline; }
.said:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
.letter { margin: 0; max-width: 26rem; white-space: pre-line; font-size: var(--ui-text-sm); }
.day { color: var(--ui-muted); font-variant-numeric: tabular-nums; }
@media (pointer: coarse) {
  li:has(.said) { align-items: center; min-height: var(--ui-touch-min); }
  .said::after { content: ''; position: absolute; inset: calc(var(--ui-space-3) * -1) calc(var(--ui-space-2) * -1); }
}
</style>
