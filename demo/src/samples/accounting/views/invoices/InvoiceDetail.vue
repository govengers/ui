<script setup lang="ts">
// One invoice beside the list: what is open and since when, what happened so far, the paper the customer
// has, and the entry behind it. The small paper leads to the page of the invoice.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import PagePaper from '../../../../../../ui/blocks/PageViewer/PagePaper.vue'
import EntryTable from '../../parts/EntryTable.vue'
import InvoicePaper from '../../parts/InvoicePaper.vue'
import type { Invoice } from '../../rules/types'
import { invoiceLink } from '../../routes'
import { books } from '../../state/books'
import InvoiceHistory from './InvoiceHistory.vue'
import InvoiceStanding from './InvoiceStanding.vue'

const props = defineProps<{ invoice: Invoice }>()
const { t } = useI18n()
const entry = computed(() => books.entries[`e-${props.invoice.id}`])
</script>

<template>
  <div class="detail">
    <InvoiceStanding :invoice="invoice" />
    <div class="what">
      <RouterLink class="paper" :to="invoiceLink(invoice.id)!" :aria-label="t('accounting.invoices.open')"><PagePaper thumb><InvoicePaper :invoice="invoice" /></PagePaper></RouterLink>
      <InvoiceHistory :invoice="invoice" />
    </div>
    <EntryTable v-if="entry" :postings="entry.postings" :date="entry.date" :title="t('accounting.invoices.detail.entry')" />
  </div>
</template>

<style scoped>
.detail { display: grid; gap: var(--ui-space-6); container-type: inline-size; }
.what { display: grid; grid-template-columns: 7.5rem minmax(0, 1fr); gap: var(--ui-space-5); align-items: start; }
.paper { display: block; outline-offset: var(--ui-space-1); box-shadow: var(--ui-shadow-sm); }
/* Beside a list in the narrowest drawer a day and what happened need the room more than the paper does. */
@container (max-width: 20rem) { .what { grid-template-columns: 5rem minmax(0, 1fr); gap: var(--ui-space-4); } }
</style>
