<script setup lang="ts">
// Sends a file that is there already to somebody else, with a line of text. It warns before an old
// version goes out, and before something leaves the only private channel that has it.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Combobox from '../../../../../ui/Combobox/Combobox.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import FileTile from '../../../../../ui/FileTile/FileTile.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import { useSubmit } from '../../../../../ui/submit'
import { useAct } from '../act'
import { shareFile } from '../commands/files'
import { heldBack, revisionOf, validOf } from '../derive/files'
import { memberCount } from '../derive/places'
import { isOffline } from '../server'
import { all, state } from '../state'
import type { Id } from '../types'
import { useWords } from '../words'
import FilePicture from './FilePicture.vue'
import { conversationWith, useReaders, useRecipients } from './recipients'

const file = defineModel<Id | undefined>()
const { t } = useI18n()
const words = useWords()
const { act } = useAct()
const recipients = useRecipients()
const readers = useReaders()

const open = computed({ get: () => file.value !== undefined, set: (now) => { if (!now) file.value = undefined } })
/** What it shows until it opens again: it is still seen on its way out. */
const shown = ref(file.value)
const to = ref<string | null>(null)
const text = ref('')
watch(file, (id, before) => {
  if (id === undefined) return
  shown.value = id
  if (before !== undefined) return // Another version of the same.
  to.value = null
  text.value = ''
})
const item = computed(() => (shown.value === undefined ? undefined : state.files[shown.value]))
const valid = computed(() => item.value && validOf(state, item.value))
const old = computed(() => valid.value !== undefined && valid.value.id !== item.value?.id)
const kept = computed(() => (item.value === undefined ? undefined : heldBack(state, item.value.id)))
const leaves = computed(() => kept.value !== undefined && to.value !== null && to.value !== kept.value.id)

const { form, busy, error, errors, clear } = useSubmit(async () => {
  const { id: sent } = item.value!, recipient = to.value!, line = text.value
  const name = recipients.value.find(({ value }) => value === recipient)?.label ?? ''
  await act(t(isOffline() ? 'chat.share.waits' : 'chat.share.done', { name }), () => {
    const { id, back } = conversationWith(recipient)
    return all(back, shareFile({ files: [sent], place: { conversation: id }, text: line }))
  }, 'throw')
  file.value = undefined
})
watch(file, clear)
</script>

<template>
  <Dialog v-model="open" :title="t('chat.share.title')" :form="form" :busy="busy" :error="error">
    <div v-if="item" class="share">
      <FileTile bare :name="item.name" :detail="[words.fromWhen(item), old ? undefined : words.standing(item)].filter(Boolean).join(', ')"><template #picture><FilePicture :file="item" fills /></template></FileTile>
      <Banner v-if="old" variant="warning" :title="t('chat.file.replaced', { revision: revisionOf(valid!) ?? '' })">
        {{ t('chat.share.old', { name: words.who(valid!.from), when: words.at(valid!.at) }) }}
        <template #action><Button size="sm" @click="file = valid!.id">{{ t('chat.share.useValid', { revision: revisionOf(valid!) ?? '' }) }}</Button></template>
      </Banner>
      <Field :label="t('chat.share.to')" :hint="readers(to)" :warning="leaves ? t('chat.share.leaves', { place: words.where(kept!.id), n: memberCount(kept!) }) : undefined" :error="errors['recipient']" required>
        <Combobox v-model="to" name="recipient" :options="recipients" :placeholder="t('chat.share.toHint')" autofocus required />
      </Field>
      <Field :label="t('chat.share.text')" optional><Textarea v-model="text" name="message" :rows="2" /></Field>
    </div>
    <template #actions="{ close }">
      <Button @click="close">{{ t('ui.cancel') }}</Button>
      <Button type="submit" :variant="old ? 'secondary' : 'primary'" data-action="shareFile" :loading="busy">{{ old ? t('chat.share.anyway', { revision: revisionOf(item!) ?? '' }) : t('chat.share.act') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.share { display: grid; gap: var(--ui-space-4); }
</style>
