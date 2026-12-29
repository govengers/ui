<script setup lang="ts">
// Back to whoever asked, with a reason. What a check found, or the change on the screen, is the reason
// already; the person only has to read it, or say it better.
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import { useSubmit } from '../../../../../ui/submit'
import { useWords } from '../words'
import type { DeskItem } from '../world'
import type { Decisions } from './useDecisions'

const props = defineProps<{ item: DeskItem; sendBack: Decisions['sendBack']; /** What it is about, for a reason that begins with it. */ quote?: string | undefined }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const words = useWords()

/** "Offer A-26-341 says 19 h for Labour, the invoice 22 h. Please clear up the €288.00." */
function found(): string {
  const check = props.item.checks.find(({ id, ok }) => id === 'offer' && !ok)
  return (check?.lines ?? []).map((line) => t('documents.desk.fromOffer', { offer: props.item.names[check!.document!] ?? '', offered: `${line.offered} ${line.unit}`, billed: `${line.billed} ${line.unit}`, text: line.text, more: words.value.money(line.more) })).join(' ')
}
const reason = ref('')
/** As it was when the reason was begun: it is about that version. */
let asked = props.item
const { form, busy, error, errors, clear } = useSubmit(async () => {
  if (await props.sendBack(asked, reason.value.trim())) open.value = false
})
watch(open, (now) => {
  if (!now) return
  asked = props.item
  reason.value = props.quote ?? found()
  clear()
}, { immediate: true })
</script>

<template>
  <Dialog v-model="open" :title="t('documents.desk.sendBackTitle', { title: item.document.title })" :description="t('documents.desk.sendBackText', { person: item.route!.askedByName })" :form="form" :busy="busy" :error="error">
    <Field :label="t('documents.desk.reason')" :error="errors['reason']" required><Textarea v-model="reason" name="reason" :rows="4" /></Field>
    <template #actions="{ close }">
      <Button @click="close">{{ t('documents.desk.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="sendBackDocument" :loading="busy">{{ t('documents.desk.sendBack') }}</Button>
    </template>
  </Dialog>
</template>
