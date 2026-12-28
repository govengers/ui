<script setup lang="ts">
// Asked before an invoice is cancelled, because nobody can take that back. Most are cancelled to be put
// right: then a draft with the same lines follows. A refusal stays in here.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from '../../../../../../ui/Button/Button.vue'
import Checkbox from '../../../../../../ui/Checkbox/Checkbox.vue'
import Dialog from '../../../../../../ui/Dialog/Dialog.vue'
import { useSubmit } from '../../../../../../ui/submit'
import { useInvoiceActs } from '../../acts/invoices'
import { nextNumber } from '../../commands/invoices'
import { useWords } from '../../parts/words'
import { invoiceTotals } from '../../rules/posting'
import type { Invoice } from '../../rules/types'
import { invoiceLink } from '../../routes'

const { t } = useI18n()
const { money } = useWords()
const router = useRouter()
const { cancelInvoice, duplicateInvoice } = useInvoiceActs()

const open = ref(false)
const again = ref(false)
const asked = ref({ number: '', next: '', amount: '' })
const { form, busy, error, clear } = useSubmit(async () => {
  const { number } = asked.value
  cancelInvoice(number)
  open.value = false
  if (again.value) await router.push(invoiceLink(duplicateInvoice(number))!)
})
defineExpose({
  show(invoice: Invoice): void {
    clear()
    again.value = false
    asked.value = { number: invoice.no, next: nextNumber(), amount: money(invoiceTotals(invoice).gross) }
    open.value = true
  },
})
</script>

<template>
  <Dialog v-model="open" size="sm" variant="danger" :title="t('accounting.invoices.cancelling.title', asked)" :description="t('accounting.invoices.cancelling.text', asked)" :form="form" :busy="busy" :error="error" :dirty="false">
    <Checkbox v-model="again" name="again" :label="t('accounting.invoices.cancelling.again')" />
    <template #actions="{ close }">
      <Button @click="close">{{ t('accounting.invoices.cancelling.keep') }}</Button>
      <Button type="submit" variant="danger" data-action="cancelInvoice" :loading="busy">{{ t('accounting.invoices.cancelling.confirm') }}</Button>
    </template>
  </Dialog>
</template>
