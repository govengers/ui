<script setup lang="ts">
// The head of the list: why these documents matter this week. The month whose return is due, and what
// it still misses here; once nothing is missing, the way on.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import PaneHead from '../../../../../../ui/Panes/PaneHead.vue'
import Skeleton from '../../../../../../ui/Skeleton/Skeleton.vue'
import { useWords } from '../../parts/words'
import { addMonths, monthOf } from '../../rules/money'
import { vatDueOf } from '../../rules/vat'
import { linkTo } from '../../routes'
import { books, today } from '../../state/books'
import { missingIn } from '../../state/derived'
import { waitingDocuments } from '../../state/documents'
import { reading } from '../../state/start'

const { t } = useI18n()
const { month: nameOf, due } = useWords()

const month = computed(() => addMonths(monthOf(today()), -1))
const title = computed(() => t('accounting.bills.list.due', { month: nameOf(month.value), day: due(vatDueOf(month.value)) }))
const next = computed((): { text: string; to?: RouteLocationRaw | undefined } => {
  if (books.periods[month.value]?.state === 'filed') return { text: t('accounting.bills.list.filed'), to: linkTo('vat', { month: month.value }) }
  const documents = waitingDocuments.value.filter(({ kind, row }) => monthOf(row.date) === month.value && !(kind === 'bill' && row.duplicateOf)).length
  if (documents > 0) return { text: t('accounting.bills.list.missing', { n: documents, month: nameOf(month.value) }, documents) }
  const { lines } = missingIn(month.value)
  if (lines > 0) return { text: t('accounting.bills.list.lines', { n: lines }, lines), to: linkTo('bank') }
  return { text: t('accounting.bills.list.complete', { month: nameOf(month.value) }), to: linkTo('vat', { month: month.value }) }
})
</script>

<template>
  <PaneHead :title="title">
    <template #subtitle><Skeleton v-if="reading === 'loading'" width="11rem" /><RouterLink v-else-if="next.to" class="on" :to="next.to">{{ next.text }}</RouterLink><template v-else>{{ next.text }}</template></template>
  </PaneHead>
</template>

<style scoped>
.on { color: var(--ui-accent); }
</style>
