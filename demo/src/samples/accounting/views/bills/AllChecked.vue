<script setup lang="ts">
// Nothing is left to check: what that makes possible, and the next piece of work.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../../ui/EmptyState/EmptyState.vue'
import { useWords } from '../../parts/words'
import { addMonths, monthOf, sum } from '../../rules/money'
import { linkTo } from '../../routes'
import { books, today } from '../../state/books'
import { missingIn, paymentOf, toPay } from '../../state/derived'
import { returnedBills } from '../../state/documents'

const { t } = useI18n()
const { money } = useWords()
const text = computed(() => [
  toPay.value.length === 0 ? t('accounting.bills.clear.nothing') : t('accounting.bills.clear.pay', { n: toPay.value.length, amount: money(sum(toPay.value.map(({ row }) => paymentOf(row).amount))) }, toPay.value.length),
  ...(returnedBills.value.length > 0 ? [t('accounting.bills.clear.returned', { n: returnedBills.value.length }, returnedBills.value.length)] : []),
].join(' '))
/** The return waits for nothing any more: that is due sooner than the payments. */
const month = computed(() => addMonths(monthOf(today()), -1))
const toVat = computed(() => (books.periods[month.value]?.state === 'open' && missingIn(month.value).lines === 0 ? linkTo('vat', { month: month.value }) : undefined))
const pays = computed(() => (toPay.value.length > 0 ? linkTo('bills.pay') : undefined))
const box = ref<HTMLElement | null>(null)
defineExpose({ focus: () => (box.value?.querySelector<HTMLElement>('a, button') ?? box.value)?.focus() })
</script>

<template>
  <div ref="box" class="clear" tabindex="-1">
    <!-- It has the page to itself, and is the end of the work: the weight of a first page, as on the bank page. -->
    <EmptyState kind="first-use" :title="t('accounting.bills.clear.title')" :description="text">
      <template v-if="toVat || pays" #action>
        <Button v-if="toVat" variant="primary" :to="toVat">{{ t('accounting.bills.clear.toVat') }}</Button>
        <Button v-if="pays" :variant="toVat ? 'secondary' : 'primary'" :to="pays">{{ t('accounting.bills.clear.toPay') }}</Button>
      </template>
    </EmptyState>
  </div>
</template>

<style scoped>
.clear:focus-visible { outline: none; }
</style>
