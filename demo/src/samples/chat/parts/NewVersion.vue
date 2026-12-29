<script setup lang="ts">
// The next version of a drawing: the file, and where it is posted. The one before is marked as replaced
// wherever it stands, so that nobody builds from it.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Combobox from '../../../../../ui/Combobox/Combobox.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import FileUpload from '../../../../../ui/blocks/FileUpload/FileUpload.vue'
import { useSubmit } from '../../../../../ui/submit'
import { useAct } from '../act'
import { addVersion, largest, nextName, typeOf } from '../commands/files'
import { postedIn, revisionOf } from '../derive/files'
import { keepFile } from '../pictures'
import { all, state } from '../state'
import type { Id } from '../types'
import { useWords } from '../words'
import { conversationWith, recipientOf, useRecipients } from './recipients'

const file = defineModel<Id | undefined>()
const emit = defineEmits<{ added: [file: Id] }>()
const { t, locale } = useI18n()
const words = useWords()
const { ask, act } = useAct()
const recipients = useRecipients()

const open = computed({ get: () => file.value !== undefined, set: (now) => { if (!now) file.value = undefined } })
const shown = ref(file.value)
const to = ref<string | null>(null)
const text = ref('')
/** What was picked. It is sent with the form, not before. */
const picked = ref<File>()
const missing = ref(false)
const item = computed(() => (shown.value === undefined ? undefined : state.files[shown.value]))
/** Where the one before stands: it is marked there. */
const places = computed(() => (item.value === undefined ? [] : [...new Set(postedIn(state, item.value.id).map((message) => message.in))]))
watch(file, (id) => {
  if (id === undefined) return
  shown.value = id
  picked.value = undefined
  missing.value = false
  text.value = ''
  to.value = places.value.length === 0 ? null : recipientOf(places.value[0]!)
})
const take = async (taken: File): Promise<{ id: string }> => {
  picked.value = taken
  missing.value = false
  return { id: 'picked' }
}

/** What it will be called: another name than the picked file has. */
const named = computed(() => (item.value === undefined ? '' : nextName(item.value, picked.value?.name)))

const { form, busy, error, clear } = useSubmit(async () => {
  missing.value = picked.value === undefined
  if (missing.value) return
  const old = item.value!, version = picked.value!
  let id: Id | undefined
  await act(t('chat.version.done', { name: named.value }), async () => {
    const { id: conversation, back } = conversationWith(to.value!)
    const added = await ask(() => addVersion({ file: old.id, place: { conversation }, picked: version.name, bytes: version.size, text: text.value }))
    keepFile(added.id, version)
    id = added.id
    return all(back, added)
  }, 'throw')
  file.value = undefined
  if (id !== undefined) emit('added', id)
})
watch(file, clear)
const list = (names: string[]): string => new Intl.ListFormat(locale.value).format(names)
</script>

<template>
  <Dialog v-model="open" :title="t('chat.version.title', { revision: revisionOf({ name: named }) ?? '' })" :form="form" :busy="busy" :error="error" :description="item && t('chat.version.text', { revision: revisionOf(item) ?? '', places: list(places.map((id) => words.where(id))) })">
    <div v-if="item" class="version">
      <Field :label="t('chat.version.file')" :error="missing ? t('chat.version.missing') : undefined" :hint="picked && picked.name !== named ? t('chat.version.named', { name: named }) : undefined" required>
        <FileUpload :key="`${shown} ${open}`" name="version" :upload="take" :accept="[typeOf(item.name)]" :max-files="1" :max-size="largest * 1024 * 1024" />
      </Field>
      <Field :label="t('chat.share.where')" required><Combobox v-model="to" name="recipient" :options="recipients" required /></Field>
      <Field :label="t('chat.version.changed')" optional><Textarea v-model="text" name="message" :rows="2" /></Field>
    </div>
    <template #actions="{ close }">
      <Button @click="close">{{ t('ui.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="addVersion" :loading="busy">{{ t('chat.version.act') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.version { display: grid; gap: var(--ui-space-4); }
</style>
