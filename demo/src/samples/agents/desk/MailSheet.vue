<script setup lang="ts">
// The letter the agent has drafted; a person reads it, changes it and sends it.
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import Sheet from '../../../../../ui/Sheet/Sheet.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'

const props = defineProps<{ mail: { to: string; subject: string; text: string }; haulier: string; busy: boolean; error: { text: string; at?: string | undefined } | null }>()
const open = defineModel<boolean>({ required: true })
const emit = defineEmits<{ send: [text: string] }>()
const { t } = useI18n()
const text = ref(props.mail.text)
watch(() => props.mail, (mail) => { text.value = mail.text })
</script>

<template>
  <Sheet v-model="open" :title="t('agents.desk.scan.mail', { name: haulier })" :busy="busy" width="34rem">
    <form id="mail" class="mail" novalidate @submit.prevent="emit('send', text)">
      <Field :label="t('agents.desk.scan.to')"><Input :model-value="mail.to" name="to" readonly /></Field>
      <Field :label="t('agents.desk.scan.subject')"><Input :model-value="mail.subject" name="subject" readonly /></Field>
      <Field :label="t('agents.desk.scan.text')" :error="error?.at === 'mail' ? error.text : undefined"><Textarea v-model="text" name="mail" :rows="12" /></Field>
      <p v-if="error && error.at === undefined" role="alert">{{ error.text }}</p>
    </form>
    <template #actions>
      <Button variant="ghost" @click="open = false">{{ t('agents.desk.act.cancel') }}</Button>
      <Button type="submit" form="mail" variant="primary" data-action="decideRequest" :loading="busy">{{ t('agents.desk.scan.send') }}</Button>
    </template>
  </Sheet>
</template>

<style scoped>
.mail { display: grid; gap: var(--ui-space-4); }
p { margin: 0; color: var(--ui-danger); }
</style>
