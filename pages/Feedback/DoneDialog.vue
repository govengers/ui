<script lang="ts">
/** Several are often done in one version: what was typed last is offered for the next one. */
let last = ''
</script>

<script setup lang="ts">
// Asks for the version something is done in, so that whoever looks it up later knows since when.
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../ui/Button/Button.vue'
import Dialog from '../../ui/Dialog/Dialog.vue'
import Field from '../../ui/Field/Field.vue'
import Input from '../../ui/Input/Input.vue'
import { useSubmit } from '../../ui/submit'

const open = defineModel<boolean>({ default: false })
const emit = defineEmits<{ done: [version: string] }>()
const { t } = useI18n({ useScope: 'global' })
const version = ref('')
watch(open, (now) => { if (now) version.value = last })
const { form } = useSubmit(async () => {
  last = version.value.trim()
  open.value = false
  emit('done', last)
})
</script>

<template>
  <Dialog v-model="open" size="sm" :title="t('feedback.doneTitle')" :form="form" :dirty="false">
    <Field :label="t('feedback.doneVersion')" :hint="t('feedback.doneHint')"><Input v-model="version" name="doneIn" autocomplete="off" placeholder="2.4.1" /></Field>
    <template #actions="{ close }">
      <Button @click="close">{{ t('ui.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="updateFeedback">{{ t('feedback.doneSave') }}</Button>
    </template>
  </Dialog>
</template>
