<script setup lang="ts">
// Nothing is left to place. It says that the books agree, and what comes next: a bill of the month
// that nobody has checked, the return that is due, an answer that is missing.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RouteLocationRaw } from 'vue-router'
import Button from '../../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../../ui/EmptyState/EmptyState.vue'
import { useWords } from '../../parts/words'
import { linkTo } from '../../routes'
import { books } from '../../state/books'
import { bank, missingIn, waiting } from '../../state/derived'
import { vatDueOf } from '../../rules/vat'

const { t } = useI18n()
const { money, date } = useWords()

interface Way { label: string; to: RouteLocationRaw | undefined }
const next = computed((): { text: string; ways: Way[] } => {
  const asked = waiting.value.length
  if (asked > 0) return { text: t('accounting.bank.agree.back', asked), ways: [{ label: t('accounting.bank.agree.show', asked), to: linkTo('bank', undefined, { tab: 'waiting' }) }] }
  const month = Object.values(books.periods).filter((period) => period.state === 'open').map(({ id }) => id).sort()[0] ?? ''
  if (month !== '2026-11') return { text: t('accounting.bank.agree.filed'), ways: [] }
  const { bills } = missingIn(month)
  const toVat = { label: t('accounting.bank.agree.toVat'), to: linkTo('vat', { month }) }
  if (bills > 0) return { text: t('accounting.bank.agree.bills', { n: bills }, bills), ways: [{ label: t('accounting.bank.agree.toBills', bills), to: linkTo('bills') }, toVat] }
  return { text: t('accounting.bank.agree.due', { date: date(vatDueOf(month)) }), ways: [toVat] }
})
const title = computed(() => (bank.value.agrees ? t('accounting.bank.agree.title', { amount: money(bank.value.statement) }) : t('accounting.bank.agree.waiting', { n: waiting.value.length }, waiting.value.length)))

const box = ref<HTMLElement | null>(null)
/** After the last line the focus comes here: on the next piece of work, or on the sentence itself. */
defineExpose({ focus: () => (box.value?.querySelector<HTMLElement>('a, button') ?? box.value)?.focus() })
</script>

<template>
  <div ref="box" class="next" tabindex="-1">
    <!-- The weight of a first page: when the books agree, this is the end of the work and not a gap in it. -->
    <EmptyState :kind="bank.agrees ? 'first-use' : undefined" :title="title" :description="next.text">
      <template v-if="next.ways.length > 0" #action><Button v-for="({ label, to }, index) in next.ways" :key="label" :variant="bank.agrees && index === 0 ? 'primary' : 'secondary'" :to="to">{{ label }}</Button></template>
    </EmptyState>
  </div>
</template>

<style scoped>
.next:focus-visible { outline: none; }
</style>
