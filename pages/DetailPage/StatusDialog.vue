<script setup lang="ts">
// StatusDialog: why a customer goes on hold or is given up. The reason stands over their page for as long as it lasts.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../ui/Button/Button.vue'
import Dialog from '../../ui/Dialog/Dialog.vue'
import Field from '../../ui/Field/Field.vue'
import Textarea from '../../ui/Textarea/Textarea.vue'
import { toast } from '../../ui/Toast/toast'
import { errorText, useSubmit } from '../../ui/submit'

/** `held`: they are on hold now. Given up they are not any more, and what they have paid can be shipped. */
const props = defineProps<{ name: string; to: 'onHold' | 'churned'; held?: boolean | undefined; act: (reason: string) => Promise<unknown> }>()
const open = defineModel<boolean>({ default: false })
const { t } = useI18n({ useScope: 'global' })
const reason = ref('')
const { form, busy, error, errors, clear } = useSubmit(async (signal) => {
  const { name, to } = props
  try {
    await props.act(reason.value.trim())
  } catch (failure) {
    // Whoever has left the page meanwhile does not see the dialog that says it.
    if (signal.aborted) toast({ message: t(`customers.detail.ask.${to}Not`, { name }), detail: errorText(failure, t), variant: 'danger' })
    throw failure
  }
  open.value = false
})
const text = computed(() => [t(`customers.detail.ask.${props.to}Text`), props.held && props.to === 'churned' && t('customers.detail.ask.offHold')].filter(Boolean).join(' '))
watch(open, (now) => {
  if (!now) return
  reason.value = ''
  clear()
})
</script>

<template>
  <Dialog v-model="open" size="sm" :title="t(`customers.detail.ask.${to}`, { name })" :description="text" :form="form" :busy="busy" :error="error">
    <Field :label="t('customers.detail.ask.why')" :hint="t('customers.detail.ask.whyHint')" :error="errors['reason']" required><Textarea v-model="reason" name="reason" :rows="3" /></Field>
    <template #actions="{ close }">
      <Button :disabled="busy" @click="close">{{ t('ui.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="updateCustomer" :loading="busy">{{ t(`customers.detail.to.${to}`) }}</Button>
    </template>
  </Dialog>
</template>
