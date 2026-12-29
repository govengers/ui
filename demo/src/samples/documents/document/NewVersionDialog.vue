<script setup lang="ts">
// A new version of the document: one file and what is new about it. That a running approval begins
// again is said before the file goes up, with the people it means.
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLivePair } from '@/api/vue'
import FileUpload from '../../../../../ui/blocks/FileUpload/FileUpload.vue'
import type { SendFile } from '../../../../../ui/blocks/FileUpload/useUploads'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import { useSubmit } from '../../../../../ui/submit'
import type { Person } from '../model/types'
import { useCommand } from '../useCommand'
import { useWords } from '../words'
import { uploads, type DocumentData } from '../world'
import { acceptedTypes, largestFile } from '../world/calls/post'

const props = defineProps<{ data: DocumentData }>()
const emit = defineEmits<{ /** The number of the new version. */ added: [version: number] }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const words = useWords()
const pair = useLivePair()
const { act, explain } = useCommand()

const next = computed(() => Math.max(...props.data.versions.map(({ number }) => number)) + 1)
/** Those who agreed already are asked again as well. */
const askedAgain = computed((): Person[] => {
  const route = props.data.routes.find(({ state }) => state === 'open' || state === 'sentBack')
  return route === undefined ? [] : route.steps.flatMap(({ people }) => people).filter(({ id }, index, all) => all.findIndex((other) => other.id === id) === index)
})

const file = shallowRef<File>()
const about = ref('')
/** Chosen is not sent yet: the file goes up with the button, together with what is new about it. */
const choose: SendFile<{ id: string }> = (picked) => {
  file.value = picked
  clear()
  return Promise.resolve({ id: picked.name })
}
const { form, busy, error, errors, clear } = useSubmit(async () => {
  // The field asks for it: nothing is sent without one.
  const picked = file.value!
  const { id, title } = props.data.document
  let made: number | undefined
  await act({
    text: (answer) => t('documents.document.newVersion.done', { n: answer?.['number'] ?? next.value, title }), onFailure: 'throw', answered: (answer) => { made = Number(answer['number']) },
    async do() {
      try {
        return await pair.value.client.upload(uploads.uploadVersion, { id, ...(about.value.trim() ? { note: about.value.trim() } : {}) }, picked as File & { type: (typeof acceptedTypes)[number] }, { multipart: true, filename: picked.name })
      } catch (failure) {
        throw explain(failure)
      }
    },
  })
  if (made === undefined) return
  open.value = false
  emit('added', made)
})
watch(open, (is) => {
  if (!is) return
  file.value = undefined
  about.value = ''
  clear()
}, { immediate: true })
</script>

<template>
  <Dialog v-model="open" :title="t('documents.document.newVersion.title', { title: data.document.title })" :form="form" :busy="busy" :error="error">
    <div class="fields">
      <Banner v-if="askedAgain.length > 0" variant="warning">{{ t('documents.document.newVersion.restarts', { people: words.people(askedAgain) }) }}</Banner>
      <Field :label="t('documents.document.newVersion.file')" :error="errors['file'] && t('documents.document.newVersion.missing')" required>
        <FileUpload name="file" :upload="choose" :accept="acceptedTypes" :max-size="largestFile" :max-files="1" />
      </Field>
      <Field :label="t('documents.document.newVersion.about')" :hint="t('documents.document.newVersion.aboutHint')"><Input v-model="about" name="note" /></Field>
    </div>
    <template #actions="{ close }">
      <Button @click="close">{{ t('documents.document.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="uploadVersion" :loading="busy">{{ t('documents.document.newVersion.upload', { n: next }) }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.fields { display: grid; gap: var(--ui-space-4); }
</style>
