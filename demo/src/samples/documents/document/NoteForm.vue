<script setup lang="ts">
// A note while it is being written, beside the page its pin stands on already. Escape puts it away only
// while nothing is written.
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import { ariaKeys } from '../../../../../ui/shortcuts'
import { useSubmit } from '../../../../../ui/submit'
import type { Id } from '../model/types'
import { headingOf } from '../papers'
import { useCommand } from '../useCommand'
import { calls } from '../world'
import type { DraftNote } from './useDocument'

const props = defineProps<{ document: Id; paper: string | null | undefined; draft: DraftNote }>()
const emit = defineEmits<{ close: []; added: [note: Id] }>()
/** What it says so far: kept by whoever keeps the pin, so that a look at another tab does not cost it. */
const written = defineModel<string>({ required: true })
const { t } = useI18n()
const { run } = useCommand()
const place = computed(() => headingOf(props.paper, props.draft.block))

const { form, busy, error, errors } = useSubmit(async () => {
  const { number, ...at } = props.draft
  let id: Id | undefined
  const done = await run({
    text: t('documents.document.note.done', { n: number }), onFailure: 'throw',
    call: calls.addNote, params: { id: props.document }, body: at, answered: (answer) => { id = String(answer['id']) },
  })
  if (!done || id === undefined) return
  sent.value = true
  emit('added', id)
})
/** On its way, or not in the list yet: what is written now would belong to no note. */
const sent = ref(false)
const fixed = computed(() => busy.value || sent.value)
const box = ref<HTMLElement>()
const focus = (): void => void nextTick(() => box.value?.querySelector('textarea')?.focus())
onMounted(focus)
// The pin was put somewhere else: what is written goes with it.
watch([() => props.draft.x, () => props.draft.y, () => props.draft.page], focus)
</script>

<template>
  <div ref="box" class="note" @keydown.esc.stop="written.trim() === '' && !fixed && emit('close')">
    <form v-bind="form" @keydown.enter="($event.metaKey || $event.ctrlKey) && ($event.currentTarget as HTMLFormElement).requestSubmit()">
      <Field :label="place ? t('documents.document.note.on', { n: draft.number, place }) : t('documents.document.note.title', { n: draft.number })" :error="errors['text'] ?? error" required>
        <Textarea v-model="written" name="text" :rows="3" :readonly="fixed" :placeholder="t('documents.document.note.placeholder')" />
      </Field>
      <div class="acts">
        <Button size="sm" variant="ghost" :disabled="fixed" @click="emit('close')">{{ t('documents.document.note.cancel') }}</Button>
        <Button size="sm" type="submit" data-action="addNote" :loading="fixed" :aria-keyshortcuts="ariaKeys('mod+enter')">{{ t('documents.document.note.add') }}</Button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.note { padding-block-end: var(--ui-space-4); margin-block-end: var(--ui-space-4); border-block-end: 1px solid var(--ui-divider); }
form { display: grid; gap: var(--ui-space-3); }
.acts { display: flex; justify-content: end; gap: var(--ui-space-2); }
</style>
