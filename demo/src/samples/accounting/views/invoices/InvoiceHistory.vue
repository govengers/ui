<script setup lang="ts">
// What happened to an invoice: issued, sent, reminded, paid, cancelled. A reminder shows what it said:
// that is what somebody asks who has the customer on the telephone.
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Popover from '../../../../../../ui/Popover/Popover.vue'
import History from '../../parts/History.vue'
import { placeOf } from '../../parts/places'
import { useWords } from '../../parts/words'
import type { Invoice } from '../../rules/types'
import { historyOf, type Happened } from '../../state/history'
import { useLetters } from './letter'

defineProps<{ invoice: Invoice }>()
const { t } = useI18n()
const { money, date } = useWords()
const { letterOf } = useLetters()
const says = (each: Happened): string => 'mail' in each && each.mail ? t(`accounting.invoices.happened.${each.what}To`, { mail: each.mail }) : t(`accounting.invoices.happened.${each.what}`, {
  ...(each.what === 'reminded' ? { level: each.level } : {}), ...('amount' in each ? { amount: money(each.amount) } : {}), ...(each.what === 'cancelled' ? { number: each.with } : {}),
})
</script>

<template>
  <History v-slot="{ row, words }" :rows="historyOf(invoice)" :says="says">
    <Popover v-if="row.what === 'reminded'" :title="t('accounting.invoices.letter.sent', { level: row.level, date: date(row.on) })">
      <template #trigger="{ expanded, toggle }"><button type="button" class="said" v-bind="expanded" @click="toggle">{{ words }}</button></template>
      <p class="letter">{{ letterOf(invoice, row.on) }}</p>
    </Popover>
    <RouterLink v-else-if="row.what === 'cancelled'" :to="placeOf.invoices(row.with)">{{ words }}</RouterLink>
    <template v-else>{{ words }}</template>
  </History>
</template>

<style scoped>
.said { all: unset; position: relative; cursor: pointer; color: var(--ui-link); text-decoration: underline; }
.said:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
.letter { margin: 0; max-width: 26rem; white-space: pre-line; font-size: var(--ui-text-sm); }
@media (pointer: coarse) { .said::after { content: ''; position: absolute; inset: calc(var(--ui-space-3) * -1) calc(var(--ui-space-2) * -1); } }
</style>
