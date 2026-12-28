<script setup lang="ts">
// Back to whoever asked, with a reason. What a check found is the reason already; the person only has
// to read it, or say it better.
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import { useSubmit } from '../../../../../ui/submit'
import { useWords } from '../words'
import type { DeskItem } from '../world'
import type { Decisions } from './useDecisions'

const props = defineProps<{ item: DeskItem; sendBack: Decisions['sendBack'] }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const words = useWords()

/** "Offer A-26-341 says 19 h for Labour, the invoice 22 h. Please clear up the €288.00." */
function found(): string {
  const check = props.item.checks.find(({ id, ok }) => id === 'offer' && !ok)
  return (check?.lines ?? []).map((line) => t('documents.desk.fromOffer', { offer: props.item.names[check!.document!] ?? '', offered: `${line.offered} ${line.unit}`, billed: `${line.billed} ${line.unit}`, text: line.text, more: words.value.money(line.more) })).join(' ')
}
const reason = ref('')
const { form, busy, error, errors, clear } = useSubmit(async () => {
  if (await props.sendBack(props.item, reason.value.trim())) open.value = false
})
watch(open, (now) => {
  if (!now) return
  reason.value = found()
  clear()
}, { immediate: true })
</script>

<template>
  <Dialog v-model="open" :title="t('documents.desk.sendBackTitle', { title: item.document.title })" :description="t('documents.desk.sendBackText', { person: item.route!.askedByName })" :busy="busy">
    <form id="desk-send-back" class="form" v-bind="form">
      <Banner v-if="error" variant="danger">{{ error }}</Banner>
      <Field :label="t('documents.desk.reason')" :error="errors['reason']" required><Textarea v-model="reason" name="reason" :rows="4" autofocus /></Field>
    </form>
    <template #actions>
      <Button :disabled="busy" @click="open = false">{{ t('documents.desk.cancel') }}</Button>
      <Button type="submit" form="desk-send-back" variant="primary" data-action="sendBackDocument" :loading="busy">{{ t('documents.desk.sendBack') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.form { display: grid; gap: var(--ui-space-4); padding-block-end: var(--ui-space-1); }
</style>
