<script setup lang="ts">
// A new heading in your list of channels, for the channel it is made for: a project that starts gets its
// own place. Only you see it.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import { useSubmit } from '../../../../../ui/submit'
import type { Id } from '../types'
import { useWords } from '../words'

const props = defineProps<{ channel: Id | undefined; move: (id: Id, section: string) => Promise<boolean> }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const words = useWords()

/** It is still read while the dialog leaves. */
const about = ref<Id>()
const name = ref('')
watch(() => props.channel, (id) => { if (id !== undefined) { about.value = id; name.value = '' } }, { immediate: true })
const title = computed(() => t('chat.channels.newSectionTitle', { name: about.value === undefined ? '' : words.where(about.value) }))
const { form, busy, errors, clear } = useSubmit(async () => {
  if (await props.move(about.value!, name.value.trim())) open.value = false
})
watch(open, clear)
</script>

<template>
  <Dialog v-model="open" size="sm" :title="title" :form="form" :busy="busy">
    <Field :label="t('chat.channels.sectionName')" :hint="t('chat.channels.sectionHint')" :error="errors['sectionName']" required><Input v-model="name" name="sectionName" :limit="30" /></Field>
    <template #actions="{ close }">
      <Button @click="close">{{ t('ui.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="moveChannel" :loading="busy">{{ t('chat.channels.newSectionAction') }}</Button>
    </template>
  </Dialog>
</template>
