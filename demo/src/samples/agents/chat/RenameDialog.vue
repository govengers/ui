<script setup lang="ts">
// A name for a conversation that says more than its first question.
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import { useAct } from '../act'
import type { Thread } from '../model'

const props = defineProps<{ thread: Thread }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const { act, busy } = useAct()
const title = ref('')
const error = ref<string>()
watch(open, (now) => { if (now) { title.value = props.thread.title; error.value = undefined } })
async function save(): Promise<void> {
  error.value = (await act('renameThread', { thread: props.thread.id, title: title.value }))?.text
  if (error.value === undefined) open.value = false
}
</script>

<template>
  <Dialog v-model="open" size="sm" :title="t('agents.chat.rename.title')" :busy="busy">
    <form id="rename" novalidate @submit.prevent="save"><Field :label="t('agents.chat.rename.name')" :error="error"><Input v-model="title" name="title" autocomplete="off" /></Field></form>
    <template #actions="{ close }">
      <Button @click="close">{{ t('agents.desk.act.cancel') }}</Button>
      <Button type="submit" form="rename" variant="primary" data-action="renameThread" :loading="busy">{{ t('agents.chat.rename.save') }}</Button>
    </template>
  </Dialog>
</template>
