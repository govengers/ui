<script setup lang="ts">
// The head of the two lists of work, bank lines and documents: the month whose return is due, what it
// still misses here, then what it misses in the other list, and once it is complete the way to it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import { linkTo } from '../routes'
import { monthOf } from '../rules/money'
import { vatDueOf } from '../rules/vat'
import { books } from '../state/books'
import { missingIn, monthDue as month, waiting } from '../state/derived'
import { waitingDocuments } from '../state/documents'
import { reading } from '../state/start'
import { useWords } from './words'

const props = defineProps<{ of: 'lines' | 'documents' }>()
const { t } = useI18n()
const { month: nameOf, due } = useWords()

const missing = computed(() => ({
  lines: missingIn(month.value).lines,
  documents: waitingDocuments.value.filter(({ kind, row }) => monthOf(row.date) === month.value && !(kind === 'bill' && row.duplicateOf)).length,
}))
const next = computed((): { text: string; to?: RouteLocationRaw | undefined } => {
  const say = (key: string, n = 0): string => t(`accounting.monthDue.${key}`, { n, month: nameOf(month.value) }, n)
  const toVat = linkTo('vat', { month: month.value })
  const other = props.of === 'lines' ? 'documents' : 'lines'
  if (books.periods[month.value]?.state === 'filed') return { text: say('filed'), to: toVat }
  const asked = waiting.value.filter(({ date }) => monthOf(date) === month.value).length
  if (props.of === 'lines' && asked > 0 && asked === missing.value.lines) return { text: say('linesWait', asked), to: linkTo('bank', {}, { tab: 'waiting' }) }
  if (missing.value[props.of] > 0) return { text: say(props.of, missing.value[props.of]) }
  if (missing.value[other] > 0) return { text: say(`${other}Next`, missing.value[other]), to: linkTo(other === 'lines' ? 'bank' : 'bills') }
  return { text: say('complete'), to: toVat }
})
</script>

<template>
  <PaneHead :title="t('accounting.monthDue.title', { month: nameOf(month), day: due(vatDueOf(month)) })">
    <template #subtitle><Skeleton v-if="reading === 'loading'" width="11rem" /><RouterLink v-else-if="next.to" class="on" :to="next.to">{{ next.text }}</RouterLink><template v-else>{{ next.text }}</template></template>
  </PaneHead>
</template>

<style scoped>
.on { color: var(--ui-link); }
</style>
