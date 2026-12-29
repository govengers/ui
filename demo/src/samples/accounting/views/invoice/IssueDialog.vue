<script lang="ts">
/** With a mail to the customer; the same, and a blank one after it; without a mail. */
export type Way = 'send' | 'another' | 'keep'
</script>

<script setup lang="ts">
// Asked before a draft gets its number, because that is for good: which number, to whom, how much. This one
// may go to another address than usual. Enter says yes; whoever writes ten of them in a row needs two keys for it.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../../ui/Button/Button.vue'
import DescriptionList from '../../../../../../ui/DescriptionList/DescriptionList.vue'
import Dialog from '../../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../../ui/Field/Field.vue'
import Input from '../../../../../../ui/Input/Input.vue'
import { useSubmit } from '../../../../../../ui/submit'
import { useInvoiceActs } from '../../acts/invoices'
import { nextNumber } from '../../commands/invoices'
import { useWords } from '../../parts/words'
import { invoiceTotals } from '../../rules/posting'
import type { Invoice } from '../../rules/types'
import { customerOf } from '../../state/derived'

const emit = defineEmits<{ issued: [number: string, way: Way] }>()
const { t } = useI18n()
const { money, date } = useWords()
const { issueInvoice } = useInvoiceActs()

const open = ref(false)
const asked = ref<{ id: string; way: Way; number: string; facts: { key: string; label: string; value: string }[] }>()
const mail = ref('')
const verb = computed(() => t(`accounting.invoice.issue.${asked.value?.way === 'keep' ? 'only' : 'send'}`))
const { form, busy, error, errors, clear } = useSubmit(async () => {
  const { id, way, number } = asked.value!
  // Another one took the number meanwhile: this is asked again, with the one that is next.
  if (nextNumber() !== number) asked.value = { ...asked.value!, number: nextNumber() }
  const issued = issueInvoice(id, way, { mail: mail.value, number })
  open.value = false
  emit('issued', issued, way)
})
defineExpose({
  show(invoice: Invoice, way: Way): void {
    const customer = customerOf(invoice.customer)!
    const say = (key: string, named: Record<string, string | number> = {}): string => t(`accounting.invoice.issue.${key}`, named)
    clear()
    mail.value = customer.mail
    asked.value = {
      id: invoice.id, way, number: nextNumber(),
      facts: [
        { key: 'to', label: say('to'), value: customer.name },
        ...(way === 'keep' ? [{ key: 'mail', label: say('mail'), value: say('noMail') }] : [{ key: 'as', label: say('as'), value: say('eInvoice') }]),
        { key: 'total', label: say('total'), value: say('totalDue', { amount: money(invoiceTotals(invoice).gross), date: date(invoice.due) }) },
      ],
    }
    open.value = true
  },
})
</script>

<template>
  <Dialog v-model="open" size="sm" :title="t('accounting.invoice.issue.title', { number: asked?.number ?? '' })" :description="t('accounting.invoice.issue.final')" :form="form" :busy="busy" :error="error" :dirty="false">
    <div v-if="asked" class="asked">
      <DescriptionList :items="asked.facts" :columns="1" />
      <Field v-if="asked.way !== 'keep'" :label="t('accounting.invoice.issue.mailTo')" :error="errors.mail" required><Input v-model="mail" type="email" name="mail" /></Field>
    </div>
    <template #actions="{ close }">
      <Button @click="close">{{ t('accounting.invoice.issue.goOn') }}</Button>
      <Button type="submit" variant="primary" autofocus data-action="issueInvoice" :loading="busy">{{ verb }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
/* Room for the focus ring of the field, which the dialog's body would cut. */
.asked { display: grid; gap: var(--ui-space-4); padding-block-end: var(--ui-space-1); }
</style>
