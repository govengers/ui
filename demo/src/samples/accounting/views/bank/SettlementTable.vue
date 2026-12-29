<script setup lang="ts">
// How the amount on the statement comes about: the documents it settles, what was waived, what
// arrived, and what stays open. Each document is a link to where it stands.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useWords } from '../../parts/words'
import { sum } from '../../rules/money'
import { discountUntil } from '../../rules/posting'
import type { Line, Match } from '../../rules/types'
import { placeOf } from '../../parts/places'
import { books } from '../../state/books'
import { customerOf, openOf, owedOn } from '../../state/derived'
import { shareOf } from '../../state/reason'

const props = defineProps<{ line: Line; match: Extract<Match, { kind: 'items' | 'receipt' }> }>()
const { t } = useI18n()
const { money, date, percent } = useWords()

const settled = computed(() => (props.match.kind === 'items' ? props.match : undefined))
const items = computed(() => (props.match.kind === 'receipt'
  ? [{ id: props.match.id, amount: props.line.amount, to: placeOf.receipts(props.match.id), name: t('accounting.bank.pays.receipt', { text: books.receipts[props.match.id]?.text ?? '' }) }]
  : props.match.items.map(({ of, id, amount }) => ({ id, amount, to: of === 'invoice' ? placeOf.invoices(id) : placeOf.bills(id), name: t(`accounting.bank.pays.${of}`, { number: of === 'invoice' ? id : (books.bills[id]?.no ?? id) }) }))))
const waived = computed(() => sum((settled.value?.rest?.postings ?? []).map(({ amount }) => amount)))
const waivedAs = computed(() => {
  if (settled.value?.rest?.why === 'fee') return t('accounting.bank.pays.fee')
  const of = settled.value?.rest?.of ?? ''
  const invoice = books.invoices[of]
  const agreed = invoice && customerOf(invoice.customer)?.discount
  const share = shareOf(waived.value, settled.value?.items.find(({ id }) => id === of)?.amount ?? 0)
  // What was agreed says until when; anything else says how much it is.
  return agreed && share === agreed.percent ? t('accounting.bank.pays.discount', { percent: agreed.percent, date: date(discountUntil(invoice, agreed)) }) : t('accounting.bank.pays.grantedOf', { percent: percent(Math.abs(share)) })
})
/** What remains on each document after this line, before or after it was reconciled. */
const remains = computed(() => (settled.value?.items ?? []).flatMap(({ of, id, amount }) => {
  const open = of === 'invoice' ? openOf({ id }) : owedOn({ id })
  const left = props.line.reconciled ? open : open - Math.abs(amount)
  return left > 0 ? [{ id, left, number: of === 'invoice' ? id : (books.bills[id]?.no ?? id) }] : []
}))
</script>

<template>
  <dl class="settles">
    <div v-for="item in items" :key="item.id"><dt><RouterLink :to="item.to">{{ item.name }}</RouterLink></dt><dd>{{ money(item.amount) }}</dd></div>
    <div v-if="waived !== 0"><dt>{{ waivedAs }}</dt><dd>{{ money(-waived) }}</dd></div>
    <div v-if="items.length > 1 || waived !== 0" class="total"><dt>{{ t(line.amount > 0 ? 'accounting.bank.pays.received' : 'accounting.bank.pays.paid') }}</dt><dd>{{ money(line.amount) }}</dd></div>
    <div v-for="{ id, left, number } in remains" :key="`open-${id}`"><dt>{{ items.length > 1 ? t('accounting.bank.pays.openOn', { number }) : t('accounting.bank.pays.open') }}</dt><dd>{{ money(left) }}</dd></div>
  </dl>
</template>

<style scoped>
.settles { margin: 0; display: grid; gap: var(--ui-space-1); font-size: var(--ui-text-sm); }
.settles div { display: flex; align-items: baseline; justify-content: space-between; gap: var(--ui-space-4); }
.settles dt { color: var(--ui-ink-2); }
@media (pointer: coarse) { .settles a { display: inline-flex; align-items: center; min-block-size: var(--ui-touch-min); } }
.settles dd { margin: 0; white-space: nowrap; font-family: var(--ui-font-figures); }
.settles .total { padding-block-start: var(--ui-space-1); border-block-start: var(--ui-border-width) solid var(--ui-border); font-weight: var(--ui-weight-medium); }
</style>
