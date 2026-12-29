<script setup lang="ts">
// The field in place of a value: Enter, the tick and leaving it save, Escape and the X put back what was
// there. A refusal stands under the field, which stays open with what was typed, and so does what somebody else has
// made of the value meanwhile.
import { inject, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Field from '../Field/Field.vue'
import { afterPress } from '../Field/validity'
import Icon from '../Icon/Icon.vue'
import Input from '../Input/Input.vue'
import { validityText } from '../submit'
import Textarea from '../Textarea/Textarea.vue'
import type { Description, DescriptionEdit } from './DescriptionList.vue'
import { draftsKey, useSaving, type Draft, type Drafts, type Save } from './saving'

const props = defineProps<{ item: Description; edit: DescriptionEdit; save: Save; of?: string | undefined; kept?: string | undefined }>()
const emit = defineEmits<{ close: [focused: boolean] }>()
defineSlots<{ default?: (props: { value: string; update: (value: string) => void; busy: boolean }) => unknown }>()

const { t } = useI18n()
const drafts = inject<Drafts>(draftsKey)!
const keep = (left: Draft): void => { if (props.kept !== undefined) drafts.set(props.kept, left) }
const { send, busy, problem, forget, lose } = useSaving(() => props.item, () => props.save, () => props.of, keep)
const stands = (): string => String(props.edit.value ?? props.item.value ?? '')
let before = stands()
const found = drafts.get(props.kept ?? '')
const draft = ref(found?.text ?? before)
const form = ref<HTMLFormElement>()
/** What was typed when it was sent the last time. */
let sent = found?.sent
/** Why it was refused before somebody went to another record and came back. */
const earlier = ref(found?.problem ?? '')
/** A field that is taken off the page loses the focus too: that is no leaving. */
let closed = false

/** What somebody else has made of it while this one was typed: only who has read that replaces it. */
const newer = ref('')
const replaced = (value: string): string => (draft.value === value ? '' : t('ui.changedMeanwhile', { text: value || t('ui.noValue') }))
/** The value it is typed over, as far as the person knows. */
let over = found?.over ?? before
if (over !== before) newer.value = replaced(before)
watch(stands, (value) => {
  if (busy.value) return
  if (draft.value === before) draft.value = over = value
  newer.value = replaced(value)
  before = value
})

function close(): void {
  closed = true
  drafts.delete(props.kept ?? '')
  emit('close', form.value?.contains(document.activeElement) ?? false)
}
async function save(): Promise<void> {
  // Asked here, said by the Field.
  if (busy.value || !form.value!.checkValidity()) return
  if (draft.value === before) return close()
  newer.value = earlier.value = ''
  over = before
  const now = sent = draft.value
  if (!await send(now)) return
  if (draft.value === now) return afterPress(close)
  // Something else was typed meanwhile, into a control of the page's own: that is what counts.
  before = now
  if (!form.value?.contains(document.activeElement)) void save()
}
function leave(event: FocusEvent): void {
  if (closed || form.value?.contains(event.relatedTarget as Node | null)) return
  // The window lost the focus, not the field.
  if (event.target === document.activeElement || busy.value) return
  // The rows below move up when it goes: the press that left it lands first.
  if (draft.value === before) afterPress(() => { if (draft.value === before && !form.value?.contains(document.activeElement)) close() })
  // Refused, and nothing was changed since, or changed by somebody else: it stays open and says so.
  else if (!newer.value && draft.value !== sent && form.value!.matches(':valid')) void save()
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

// The record goes with the field open: by the way back, by a press on the next row. What it holds is kept for its `record`,
// and nothing is sent any more, for `save` may be about another one by now. A list that is about one thing alone saves it.
onBeforeUnmount(() => {
  if (closed || draft.value === before) return
  // It may go before it ever stood on the page.
  const wrong = form.value?.querySelector<HTMLInputElement>(':is(input, textarea):invalid')
  const why = wrong ? validityText(wrong, t) : newer.value || (draft.value === sent ? problem.value || earlier.value : '')
  keep({ text: draft.value, over, ...(!busy.value && { sent, problem: newer.value ? '' : problem.value || earlier.value }) })
  // On its way still: what became of it is said when that is known.
  if (busy.value) return
  if (props.kept === undefined && !why) void send(draft.value)
  // Passed by once more, nothing new is to be said.
  else if (draft.value !== found?.text) lose(draft.value, why || t('ui.draftKept'))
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
    <Field :label="item.label" hide-label :required="edit.required" :error="newer || problem || earlier" class="ui-description-editor__field">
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
