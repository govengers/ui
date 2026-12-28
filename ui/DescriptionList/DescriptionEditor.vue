<script setup lang="ts">
// The field in place of a value: Enter, the tick and leaving it save, Escape and the X put back what was
// there. A refusal stands under the field, which stays open with what was typed.
import { inject, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Field from '../Field/Field.vue'
import Icon from '../Icon/Icon.vue'
import Input from '../Input/Input.vue'
import { validityText } from '../submit'
import Textarea from '../Textarea/Textarea.vue'
import type { Description, DescriptionEdit } from './DescriptionList.vue'
import { draftsKey, useSaving, type Drafts, type Save } from './saving'

const props = defineProps<{ item: Description; edit: DescriptionEdit; save: Save; kept?: string | undefined }>()
const emit = defineEmits<{ close: [focused: boolean] }>()
defineSlots<{ default?: (props: { value: string; update: (value: string) => void; busy: boolean }) => unknown }>()

const { t } = useI18n()
const { send, busy, problem, forget } = useSaving(() => props.item, () => props.save)
const drafts = inject<Drafts>(draftsKey)!
let before = String(props.edit.value ?? props.item.value ?? '')
const found = drafts.get(props.kept ?? '')
const draft = ref(found?.text ?? before)
const form = ref<HTMLFormElement>()
/** What was typed when it was sent the last time. */
let sent = found?.sent
/** Why it was refused before somebody went to another record and came back. */
const earlier = ref(found?.problem ?? '')
/** A field that is taken off the page loses the focus too: that is no leaving. */
let closed = false

function close(): void {
  closed = true
  drafts.delete(props.kept ?? '')
  emit('close', form.value?.contains(document.activeElement) ?? false)
}
async function save(): Promise<void> {
  // Asked here, said by the Field.
  if (busy.value || !form.value!.checkValidity()) return
  if (draft.value === before) return close()
  earlier.value = ''
  const now = sent = draft.value
  if (!await send(now)) return
  if (draft.value === now) return close()
  // Something else was typed meanwhile, into a control of the page's own: that is what counts.
  before = now
  if (!form.value?.contains(document.activeElement)) void save()
}
function leave(event: FocusEvent): void {
  if (closed || form.value?.contains(event.relatedTarget as Node | null)) return
  // The window lost the focus, not the field.
  if (event.target === document.activeElement || busy.value) return
  if (draft.value === before) close()
  // Refused, and nothing was changed since: it stays open and says why.
  else if (draft.value !== sent && form.value!.matches(':valid')) void save()
}
function update(value: string | number | null): void {
  draft.value = String(value ?? '')
  earlier.value = ''
  forget()
}
/** Escape, and Ctrl or Cmd with Enter for several lines. A letter that is still being composed keeps both to itself. */
function press(event: KeyboardEvent): void {
  if (event.isComposing) return
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    if (!busy.value) close()
  } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault()
    void save()
  }
}

// The record goes and the field with it.
onBeforeUnmount(() => {
  if (closed || props.kept === undefined || draft.value === before) return
  // On its way still: whether it will be refused nobody here will know.
  drafts.set(props.kept, busy.value ? { text: draft.value } : { text: draft.value, sent, problem: problem.value || earlier.value })
})
onMounted(async () => {
  await nextTick()
  const control = form.value?.querySelector<HTMLElement>('input, textarea, button')
  // Left here before: nobody asked for it just now, so it says what is wrong and leaves the focus where it is.
  if (found !== undefined) {
    if (!earlier.value && (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) && !control.validity.valid) earlier.value = validityText(control, t)
    return
  }
  control?.focus()
  if (control instanceof HTMLInputElement) control.select()
  // A note is gone on with, not written anew.
  if (control instanceof HTMLTextAreaElement) control.setSelectionRange(control.value.length, control.value.length)
})
</script>

<template>
  <form ref="form" class="ui-description-editor" novalidate @submit.prevent.stop="save" @focusout="leave" @keydown="press">
    <Field :label="item.label" hide-label :required="edit.required" :error="problem || earlier" class="ui-description-editor__field">
      <slot :value="draft" :update="update" :busy="busy">
        <Textarea v-if="edit.multiline" size="sm" :rows="2" :name="item.key" :limit="edit.limit" :readonly="busy" :model-value="draft" @update:model-value="update" />
        <Input v-else size="sm" :name="item.key" :type="edit.type" :limit="edit.limit" :readonly="busy" :model-value="draft" @update:model-value="update" />
      </slot>
    </Field>
    <!-- The press keeps the focus in the field, so it is no leaving. -->
    <span class="ui-description-editor__actions" @mousedown.prevent>
      <Button type="submit" size="sm" variant="ghost" :label="t('ui.save')" :loading="busy"><template #icon><Icon name="check" /></template></Button>
      <Button size="sm" variant="ghost" :label="t('ui.cancel')" :disabled="busy" @click="close"><template #icon><Icon name="x" /></template></Button>
    </span>
  </form>
</template>

<style scoped>
/* Taller than the row on a touch screen: then it grows down, away from the name above it. */
.ui-description-editor { display: flex; align-items: flex-start; gap: var(--ui-space-1); margin-block: max(0px, (2rem - var(--ui-control-h-sm)) / 2) calc((2rem - var(--ui-control-h-sm)) / 2); }
/* The text in the field stands where the text of the value stood. */
.ui-description-editor__field { flex: 1 1 auto; min-width: 0; max-width: 28rem; margin-inline-start: calc(-1 * (var(--ui-control-px) + var(--ui-border-width))); }
.ui-description-editor__actions { flex: none; display: flex; }
</style>
