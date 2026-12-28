<script setup lang="ts">
// How the amount on the statement comes about: the documents it settles, what was waived, what
// arrived, and what stays open. Shown only where that is more than one plain amount.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useWords } from '../../parts/words'
import { addDays, sum } from '../../rules/money'
import type { Line, Match } from '../../rules/types'
import { invoiceLink, linkTo } from '../../routes'
import { books } from '../../state/books'
import { customerOf, openOf, owedOn } from '../../state/derived'

const props = defineProps<{ line: Line; match: Extract<Match, { kind: 'items' }> }>()
const { t } = useI18n()
const { money, date } = useWords()

const items = computed(() => props.match.items.map(({ of, id, amount }) => ({ id, amount, to: of === 'invoice' ? invoiceLink(id) : linkTo('bills', undefined, { id }), name: t(`accounting.bank.pays.${of}`, { number: of === 'invoice' ? id : (books.bills[id]?.no ?? id) }) })))
const waived = computed(() => sum((props.match.rest?.postings ?? []).map(({ amount }) => amount)))
const waivedAs = computed(() => {
  if (props.match.rest?.why === 'fee') return t('accounting.bank.pays.fee')
  const invoice = books.invoices[props.match.items[0]?.id ?? '']
  const discount = invoice && customerOf(invoice.customer)?.discount
  return discount ? t('accounting.bank.pays.discount', { percent: discount.percent, date: date(addDays(invoice.date, discount.days)) }) : t('accounting.bank.pays.granted')
})
/** What remains on the document after this line, before or after it was placed. */
const remains = computed(() => {
  const item = props.match.items.at(-1)
  if (item === undefined) return 0
  const open = item.of === 'invoice' ? openOf({ id: item.id }) : owedOn({ id: item.id })
  return props.line.placed ? open : open - Math.abs(item.amount)
})
const worthIt = computed(() => items.value.length > 1 || waived.value !== 0 || remains.value > 0)
</script>

<template>
  <dl v-if="worthIt" class="settles">
    <div v-for="item in items" :key="item.id"><dt><component :is="item.to ? RouterLink : 'span'" :to="item.to">{{ item.name }}</component></dt><dd>{{ money(item.amount) }}</dd></div>
    <div v-if="waived !== 0"><dt>{{ waivedAs }}</dt><dd>{{ money(-waived) }}</dd></div>
    <div v-if="items.length > 1 || waived !== 0" class="total"><dt>{{ t(line.amount > 0 ? 'accounting.bank.pays.received' : 'accounting.bank.pays.paid') }}</dt><dd>{{ money(line.amount) }}</dd></div>
    <div v-if="remains > 0"><dt>{{ t('accounting.bank.pays.open') }}</dt><dd>{{ money(remains) }}</dd></div>
  </dl>
</template>

<style scoped>
.settles { margin: 0; display: grid; gap: var(--ui-space-1); font-size: var(--ui-text-sm); }
.settles div { display: flex; justify-content: space-between; gap: var(--ui-space-4); }
.settles dt { color: var(--ui-ink-2); }
.settles dd { margin: 0; white-space: nowrap; font-family: var(--ui-font-figures); }
.settles .total { padding-block-start: var(--ui-space-1); border-block-start: var(--ui-border-width) solid var(--ui-border); font-weight: var(--ui-weight-medium); }
</style>
