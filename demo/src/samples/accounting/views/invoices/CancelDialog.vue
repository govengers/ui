<script setup lang="ts">
// Asked before an invoice is cancelled, because nobody can take that back. A refusal stays in here.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../../ui/Dialog/Dialog.vue'
import { useSubmit } from '../../../../../../ui/submit'
import { useInvoiceActs } from '../../acts/invoices'
import { nextNumber } from '../../commands/invoices'
import { useWords } from '../../parts/words'
import { invoiceTotals } from '../../rules/posting'
import type { Invoice } from '../../rules/types'

const { t } = useI18n()
const { money } = useWords()
const { cancelInvoice } = useInvoiceActs()

const open = ref(false)
const asked = ref({ number: '', next: '', amount: '' })
const { form, busy, error } = useSubmit(async () => {
  await cancelInvoice(asked.value.number)
  open.value = false
})
defineExpose({
  show(invoice: Invoice): void {
    asked.value = { number: invoice.no, next: nextNumber(), amount: money(invoiceTotals(invoice).gross) }
    open.value = true
  },
})
</script>

<template>
  <Dialog v-model="open" size="sm" variant="danger" :title="t('accounting.invoices.cancelling.title', asked)" :description="t('accounting.invoices.cancelling.text', asked)">
    <form id="cancel-invoice" v-bind="form"><p v-if="error" class="error" role="alert">{{ error }}</p></form>
    <template #actions>
      <Button variant="ghost" @click="open = false">{{ t('accounting.invoices.cancelling.keep') }}</Button>
      <Button type="submit" form="cancel-invoice" variant="danger" data-action="cancelInvoice" :loading="busy">{{ t('accounting.invoices.cancelling.confirm') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.error { margin: 0; color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
