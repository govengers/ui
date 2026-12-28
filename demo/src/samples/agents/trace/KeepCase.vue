<script setup lang="ts">
// A run that went wrong becomes a case of the agent's test: what it is about, and what would have been right.
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import MoneyInput from '../../../../../ui/MoneyInput/MoneyInput.vue'
import { useAct } from '../act'
import type { Run } from '../model'

const props = defineProps<{ run: Run }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const { act, busy } = useAct()
const title = ref('')
const right = ref<number | null>(null)
const error = ref<string>()
watch(open, (now) => { if (now) { title.value = props.run.title; right.value = null; error.value = undefined } })
async function keep(): Promise<void> {
  if (right.value === null) { error.value = t('agents.refused.amount'); return }
  const refused = await act('keepAsCase', { run: props.run.id, title: title.value, right: right.value })
  error.value = refused?.text
  if (refused === null) open.value = false
}
</script>

<template>
  <Dialog v-model="open" size="sm" :title="t('agents.trace.keep')" :description="t('agents.trace.keepText')" :busy="busy" :error="error">
    <form id="keep" @submit.prevent="keep">
      <Field :label="t('agents.trace.keepTitle')"><Input v-model="title" name="title" /></Field>
      <Field :label="t('agents.trace.right')" :hint="t('agents.trace.rightHint')"><MoneyInput v-model="right" name="right" currency="EUR" /></Field>
    </form>
    <template #actions="{ close }">
      <Button @click="close">{{ t('agents.desk.act.cancel') }}</Button>
      <Button type="submit" form="keep" variant="primary" data-action="keepAsCase" :loading="busy">{{ t('agents.trace.keepSave') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
form { display: grid; gap: var(--ui-space-4); }
</style>
