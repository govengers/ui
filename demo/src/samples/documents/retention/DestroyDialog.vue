<script setup lang="ts">
// The one act without a way back: it says how many of which kind, and which they are for whoever asks, what
// of it is on paper as well, and has the number typed. The focus begins in that field, never on the red Button.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Disclosure from '../../../../../ui/Disclosure/Disclosure.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import { useSubmit } from '../../../../../ui/submit'
import { useCommand } from '../useCommand'
import { useWords } from '../words'
import { calls, type ShownDocument } from '../world'
import { useKinds } from './kinds'

const props = defineProps<{ documents: readonly ShownDocument[] }>()
const emit = defineEmits<{ started: [] }>()
const open = defineModel<boolean>({ required: true })
const { t, locale } = useI18n()
const words = useWords()
const commands = useCommand()

const number = computed(() => props.documents.length)
const list = (parts: string[]): string => new Intl.ListFormat(locale.value).format(parts)
const kinds = useKinds()
const paper = computed(() => list(props.documents.flatMap(({ title, paperCopy: place }) => (place === null ? [] : [t('documents.retention.ask.copy', { title, place })]))))
const typed = ref('')
const { form, busy, error, errors, clear } = useSubmit(async () => {
  await commands.runForGood(calls.destroyDocuments, {}, { documents: props.documents.map(({ id }) => id) })
  open.value = false
  emit('started')
})
watch(open, (is) => {
  if (!is) return
  typed.value = ''
  clear()
}, { immediate: true })
</script>

<template>
  <Dialog v-model="open" variant="danger" :title="t('documents.retention.ask.title', { n: number, title: documents[0]?.title ?? '' }, number)" :description="t('documents.retention.ask.text')" :form="form" :busy="busy" :error="error" :dirty="false">
    <div class="fields">
      <Disclosure v-if="number > 1" open quiet :label="kinds(documents)">
        <ul class="which" tabindex="0" :aria-label="kinds(documents)"><li v-for="document in documents" :key="document.id"><span>{{ document.title }}</span><span>{{ [document.id, document.from, document.date && words.day(document.date)].filter(Boolean).join(', ') }}</span></li></ul>
      </Disclosure>
      <p v-else-if="documents[0]">{{ [documents[0].from, documents[0].date && words.day(documents[0].date)].filter(Boolean).join(', ') }}</p>
      <p v-if="paper">{{ t('documents.retention.ask.paper', { list: paper }) }}</p>
      <Field :label="t('documents.retention.ask.confirm', { n: number })" :error="errors['confirm']" required>
        <Input v-model="typed" name="confirm" autofocus inputmode="numeric" autocomplete="off" :pattern="String(number)" :title="t('documents.retention.ask.wrong', { n: number })" />
      </Field>
    </div>
    <template #actions="{ close }">
      <Button @click="close">{{ t('documents.retention.ask.cancel') }}</Button>
      <Button type="submit" variant="danger" data-action="destroyDocuments" :loading="busy">{{ t('documents.retention.destroy', { n: number }) }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.fields { display: grid; gap: var(--ui-space-4); }
.fields p { margin: 0; }
/* As many as one screen of a phone holds beside the question; the rest scrolls. */
.which { max-block-size: 28dvh; overflow: auto; margin: 0; padding: 0; border-block: var(--ui-border-width) solid var(--ui-divider); font-size: var(--ui-text-sm); list-style: none; }
.which:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
.which > li { display: grid; padding-block: var(--ui-space-2); }
.which > li + li { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.which > li > :last-child { color: var(--ui-ink-2); }
</style>
