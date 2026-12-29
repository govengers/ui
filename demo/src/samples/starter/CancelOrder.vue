<script setup lang="ts">
// CancelOrder: asks for the reason, which stays with the order, and says what has to go back to a customer who
// has paid. The dialog stays until it went through.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import type { Order } from '@/fake/api'
import Button from '../../../../ui/Button/Button.vue'
import Dialog from '../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../ui/Field/Field.vue'
import Textarea from '../../../../ui/Textarea/Textarea.vue'
import { toast } from '../../../../ui/Toast/toast'
import { formatCurrency } from '../../../../ui/format'
import { errorText, useSubmit } from '../../../../ui/submit'

const props = defineProps<{ order: Order; act: (reason: string) => Promise<unknown> }>()
const open = defineModel<boolean>({ required: true })
const { t, locale } = useI18n()
const router = useRouter()
const reason = ref('')
const text = computed(() => {
  const { customerName: name, paidAt, total, vat, currency } = props.order
  return paidAt === null ? t('starter.order.cancelText') : t('starter.order.cancelPaid', { name, amount: formatCurrency(total + vat, locale.value, currency) })
})
const { form, busy, error, errors, clear } = useSubmit(async (signal) => {
  const { id, number } = props.order
  try {
    await props.act(reason.value.trim())
  } catch (failure) {
    // Whoever has left meanwhile does not see the dialog that says it, and takes the order for cancelled.
    if (signal.aborted) toast({ message: t('starter.order.notCancelled', { number }), detail: errorText(failure, t), variant: 'danger', action: { label: t('starter.order.toIt'), run: () => void router.push({ name: 'orders.detail', params: { id } }) } })
    throw failure
  }
  open.value = false
})
watch(open, (now) => {
  if (!now) return
  reason.value = ''
  clear()
})
</script>

<template>
  <Dialog v-model="open" size="sm" variant="danger" :title="t('starter.order.cancelTitle', { number: order.number })" :description="text" :form="form" :busy="busy" :error="error">
    <Field :label="t('starter.order.reason')" :error="errors['reason'] && t('starter.order.reasonRequired')" required><Textarea v-model="reason" name="reason" :rows="3" /></Field>
    <template #actions="{ close }">
      <Button :disabled="busy" @click="close">{{ t('starter.order.keep') }}</Button>
      <Button type="submit" variant="danger" data-action="cancelOrder" :loading="busy">{{ t('starter.order.cancel') }}</Button>
    </template>
  </Dialog>
</template>
