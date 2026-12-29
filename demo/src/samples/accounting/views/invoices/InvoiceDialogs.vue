<script setup lang="ts">
// The questions an invoice can bring up: the letter before it goes out, how much was paid, whether it is
// really to be cancelled.
import { useTemplateRef } from 'vue'
import type { Invoice } from '../../rules/types'
import CancelDialog from './CancelDialog.vue'
import PaymentDialog from './PaymentDialog.vue'
import ReminderDialog from './ReminderDialog.vue'

defineEmits<{ sent: [] }>()
const letters = useTemplateRef<InstanceType<typeof ReminderDialog>>('letters')
const cancelling = useTemplateRef<InstanceType<typeof CancelDialog>>('cancelling')
const paying = useTemplateRef<InstanceType<typeof PaymentDialog>>('paying')
defineExpose({
  remind: (invoices: readonly Invoice[]): void => letters.value?.show(invoices),
  cancel: (invoice: Invoice): void => cancelling.value?.show(invoice),
  pay: (invoice: Invoice): void => paying.value?.show(invoice),
})
</script>

<template>
  <ReminderDialog ref="letters" @sent="$emit('sent')" />
  <PaymentDialog ref="paying" />
  <CancelDialog ref="cancelling" />
</template>
