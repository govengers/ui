<script setup lang="ts">
// An invoice that is out: nothing in it can be changed any more. What is still open leads, then what was
// delivered, what happened since, and the entry behind it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import DescriptionList from '../../../../../../ui/DescriptionList/DescriptionList.vue'
import LineItems from '../../../../../../ui/blocks/LineItems/LineItems.vue'
import type { PageAction } from '../../../../../../ui/PageHeader/PageActions.vue'
import EntryTable from '../../parts/EntryTable.vue'
import { useWords } from '../../parts/words'
import type { Invoice } from '../../rules/types'
import { books } from '../../state/books'
import { customerOf } from '../../state/derived'
import InvoiceActions from '../invoices/InvoiceActions.vue'
import InvoiceHistory from '../invoices/InvoiceHistory.vue'
import InvoiceStanding from '../invoices/InvoiceStanding.vue'
import { toFields, useLineChoices } from './lines'

const props = defineProps<{ invoice: Invoice; /** What can be done with it, where the head of the page is out of sight. */ actions: readonly PageAction[]; /** One pane at a time: two short columns instead of one long. */ narrow: boolean }>()
const { t } = useI18n()
const { date, country } = useWords()
const { units, taxes } = useLineChoices(() => props.invoice)
const entry = computed(() => books.entries[`e-${props.invoice.id}`])
const facts = computed(() => {
  const { to, customer, date: day, delivered, due, note, cancels } = props.invoice
  const of = to ?? customerOf(customer)
  return [
    { key: 'customer', label: t('accounting.invoice.field.customer'), value: of?.name },
    { key: 'address', label: t('accounting.invoice.field.address'), value: of && [of.street, `${of.zip} ${of.city}`, of.country && country(of.country)].filter(Boolean).join(', ') },
    { key: 'date', label: t('accounting.invoice.field.date'), value: date(day) },
    ...(cancels ? [] : [{ key: 'delivered', label: t('accounting.invoice.field.delivered'), value: date(delivered ?? day) }, { key: 'due', label: t('accounting.invoice.field.due'), value: date(due) }]),
    ...(of?.vatId ? [{ key: 'vatId', label: t('accounting.invoice.field.vatId'), value: of.vatId }] : []),
    ...(note ? [{ key: 'note', label: t('accounting.invoice.field.note'), value: note, wide: true }] : []),
  ]
})
</script>

<template>
  <div class="issued">
    <InvoiceStanding :invoice="invoice" />
    <InvoiceActions v-if="actions.length > 0" class="doings" :actions="actions" />
    <DescriptionList :items="facts" :stacked="narrow" />
    <LineItems readonly :model-value="toFields(invoice.lines, invoice.id)" :units="units" :taxes="taxes" :label="t('accounting.invoice.lines')" />
    <div class="after">
      <InvoiceHistory :invoice="invoice" />
      <EntryTable v-if="entry" :postings="entry.postings" :date="entry.date" :title="t('accounting.invoices.detail.entry')" />
    </div>
  </div>
</template>

<style scoped>
.issued { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-6); container-type: inline-size; }
.doings { --_doings: flex-start; }
.after { display: grid; gap: var(--ui-space-6) var(--ui-space-8); align-items: start; }
@container (min-width: 44rem) { .after { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
