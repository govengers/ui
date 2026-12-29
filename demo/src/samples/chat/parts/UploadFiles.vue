<script setup lang="ts">
// New files and where they go: they are taken in one by one while one chooses, and posted together with
// a line of text. Nothing is kept of what is not posted.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Combobox from '../../../../../ui/Combobox/Combobox.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import FileUpload from '../../../../../ui/blocks/FileUpload/FileUpload.vue'
import { useSubmit } from '../../../../../ui/submit'
import { useAct } from '../act'
import { largest, shareFile, uploadFile } from '../commands/files'
import { keepFile } from '../pictures'
import { isOffline } from '../server'
import { all, type Inverse } from '../state'
import type { Id } from '../types'
import { conversationWith, useReaders, useRecipients } from './recipients'

const open = defineModel<boolean>({ default: false })
const props = defineProps<{ /** Dropped on the page before it opened. */ files?: readonly File[] | undefined }>()
const { t } = useI18n()
const { ask, act } = useAct()
const recipients = useRecipients()
const readers = useReaders()

const to = ref<string | null>(null)
const text = ref('')
const sending = ref(false)
/** What is there and not posted yet, each with the way to let it go. */
const taken = ref(new Map<Id, Inverse>())
const count = computed(() => taken.value.size)
const place = useTemplateRef<{ add(files: readonly File[]): void }>('place')
/** Another opening is another list. */
const turn = ref(0)

watch(open, async (now) => {
  if (!now) {
    for (const letGo of taken.value.values()) letGo()
    taken.value.clear()
    return
  }
  turn.value += 1
  to.value = null
  text.value = ''
  await nextTick()
  if (props.files?.length) place.value?.add(props.files)
}, { immediate: true, flush: 'post' })

async function take(file: File, { signal }: { signal: AbortSignal }): Promise<{ id: Id }> {
  const opening = turn.value
  const added = await ask(() => uploadFile({ name: file.name, bytes: file.size }))
  // Taken away on its way, or the dialog is gone: what comes in now is not posted with the others.
  if (signal.aborted || !open.value || opening !== turn.value) {
    added()
    return { id: added.id }
  }
  keepFile(added.id, file)
  taken.value.set(added.id, added)
  return { id: added.id }
}
async function letGo(id: Id): Promise<void> {
  taken.value.get(id)?.()
  taken.value.delete(id)
}

const { form, busy, error, errors, clear } = useSubmit(async () => {
  const files = [...taken.value.keys()], recipient = to.value!, line = text.value
  const name = recipients.value.find(({ value }) => value === recipient)?.label ?? ''
  await act(isOffline() ? t('chat.upload.waits', { n: files.length, name }, files.length) : t('chat.upload.done', { n: files.length, name }, files.length), () => {
    const { id, back } = conversationWith(recipient)
    return all(back, shareFile({ files, place: { conversation: id }, text: line }))
  }, 'throw')
  // They belong to a message now.
  taken.value.clear()
  open.value = false
})
watch(open, clear)
/** Until one is there, or on its way: a file that is dropped says nothing to the form. */
const missing = computed(() => (errors['files'] && count.value === 0 && !sending.value ? t('chat.upload.missing') : undefined))
</script>

<template>
  <Dialog v-model="open" :title="t('chat.upload.title')" :form="form" :busy="busy" :error="error" :dirty="count > 0 || undefined">
    <div class="upload">
      <Field :label="t('chat.upload.files')" :error="missing" required>
        <FileUpload ref="place" :key="turn" name="files" :upload="take" :remove="letGo" :max-size="largest * 1024 * 1024" @busy="sending = $event" />
      </Field>
      <Field :label="t('chat.share.where')" :hint="readers(to)" :error="errors['recipient']" required><Combobox v-model="to" name="recipient" :options="recipients" :placeholder="t('chat.share.toHint')" required /></Field>
      <Field :label="t('chat.share.text')" optional><Textarea v-model="text" name="message" :rows="2" /></Field>
    </div>
    <template #actions="{ close }">
      <Button @click="close">{{ t('ui.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="shareFile" :loading="busy || sending">{{ t('chat.upload.act', count) }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.upload { display: grid; gap: var(--ui-space-4); }
</style>
