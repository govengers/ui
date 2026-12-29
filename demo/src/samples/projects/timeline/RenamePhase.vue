<script setup lang="ts">
// Another name for a phase.
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import { useSubmit } from '../../../../../ui/submit'
import { useCommands } from '../commands'
import type { Phase } from '../model'

const isOpen = defineModel<boolean>({ default: false })
const props = defineProps<{ phase: Phase | undefined }>()
const { t } = useI18n()
const { renamePhase } = useCommands()
const name = ref('')
const { form, busy, error, errors, clear } = useSubmit(async () => {
  if (props.phase && name.value.trim() !== props.phase.name) await renamePhase(props.phase, name.value.trim(), { onFailure: 'throw' })
  isOpen.value = false
})
watch(isOpen, (now) => { if (now) { clear(); name.value = props.phase?.name ?? '' } })
</script>

<template>
  <Dialog v-model="isOpen" :title="t('projects.phase.rename')" :form="form" :busy="busy" :error="error">
    <Field :label="t('projects.phase.name')" :error="errors.name" required><Input v-model="name" name="name" autofocus /></Field>
    <template #actions="{ close }">
      <Button @click="close">{{ t('projects.phase.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="updatePhase" :loading="busy">{{ t('projects.phase.save') }}</Button>
    </template>
  </Dialog>
</template>
