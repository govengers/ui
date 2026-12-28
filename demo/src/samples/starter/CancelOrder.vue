<script setup lang="ts">
// CancelOrder: asks for the reason, because the customer reads it. The dialog stays until it went through.
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Order } from '@/fake/api'
import Banner from '../../../../ui/Banner/Banner.vue'
import Button from '../../../../ui/Button/Button.vue'
import Dialog from '../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../ui/Field/Field.vue'
import Textarea from '../../../../ui/Textarea/Textarea.vue'
import { useSubmit } from '../../../../ui/submit'

const props = defineProps<{ order: Order; act: (reason: string) => Promise<unknown> }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const reason = ref('')
const { form, busy, error, errors, clear } = useSubmit(async () => {
  await props.act(reason.value.trim())
  open.value = false
})
watch(open, (now) => {
  if (!now) return
  reason.value = ''
  clear()
})
</script>

<template>
  <Dialog v-model="open" size="sm" variant="danger" :title="t('starter.order.cancelTitle', { number: order.number })" :description="t('starter.order.cancelText', { name: order.customerName })" :busy="busy">
    <form id="order-cancel" class="form" v-bind="form">
      <Banner v-if="error" variant="danger">{{ error }}</Banner>
      <Field :label="t('starter.order.reason')" :error="errors['reason'] && t('starter.order.reasonRequired')" required><Textarea v-model="reason" name="reason" :rows="3" /></Field>
    </form>
    <template #actions>
      <Button :disabled="busy" @click="open = false">{{ t('starter.order.keep') }}</Button>
      <Button type="submit" form="order-cancel" variant="danger" data-action="cancelOrder" :loading="busy">{{ t('starter.order.cancel') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.form { display: grid; gap: var(--ui-space-4); }
</style>
