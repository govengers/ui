<script setup lang="ts">
// Somebody pays at the counter. All of it, unless another amount is typed: then what is left stays open or
// was the discount.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../../ui/Field/Field.vue'
import MoneyInput from '../../../../../../ui/MoneyInput/MoneyInput.vue'
import RadioGroup from '../../../../../../ui/RadioGroup/RadioGroup.vue'
import { useSubmit } from '../../../../../../ui/submit'
import { useInvoiceActs } from '../../acts/invoices'
import { useWords } from '../../parts/words'
import type { Invoice } from '../../rules/types'
import { customerOf, openOf } from '../../state/derived'

const { t } = useI18n()
const { money } = useWords()
const { payCash } = useInvoiceActs()
const say = (key: string, named: Record<string, string> = {}): string => t(`accounting.invoices.paying.${key}`, named)

const open = ref(false)
const asked = ref({ id: '', customer: '', open: 0 })
const amount = ref<number | null>(null)
const rest = ref<'open' | 'discount'>('open')
const left = computed(() => asked.value.open - (amount.value ?? 0))
const { form, busy, error, errors, clear } = useSubmit(async () => {
  await payCash(asked.value.id, amount.value ?? 0, left.value > 0 ? rest.value : 'open')
  open.value = false
})
defineExpose({
  show(invoice: Invoice): void {
    clear()
    asked.value = { id: invoice.id, customer: customerOf(invoice.customer)?.name ?? '', open: openOf(invoice) }
    amount.value = asked.value.open
    rest.value = 'open'
    open.value = true
  },
})
</script>

<template>
  <Dialog v-model="open" size="sm" :title="say('title', { number: asked.id })" :description="say('text', { customer: asked.customer, amount: money(asked.open) })" :form="form" :busy="busy" :error="error" :dirty="false">
    <div class="paying">
      <Field :label="say('amount')" :error="errors['amount']" required><MoneyInput v-model="amount" name="amount" :min="1" :max="asked.open" :rest="asked.open" :rest-label="say('all')" /></Field>
      <Field v-if="left > 0 && amount" group :label="say('left', { amount: money(left) })"><RadioGroup v-model="rest" name="rest" :options="(['open', 'discount'] as const).map((value) => ({ value, label: say(value) }))" /></Field>
    </div>
    <template #actions="{ close }">
      <Button @click="close">{{ t('ui.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="recordPayment" :loading="busy">{{ say('confirm') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.paying { display: grid; gap: var(--ui-space-4); }
</style>
