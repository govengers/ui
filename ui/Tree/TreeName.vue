<script lang="ts">
/** `begun`: the field had the focus once. */
export interface Draft { name: string; why?: string | undefined; begun?: boolean }
</script>

<script setup lang="ts">
// The name of a node while it is typed: in the place of the label, saved with Enter or by going on, left
// with Escape. When it does not go through, what was typed stays and the reason stands under it, also when
// somebody has gone on, or closed the folder over it: a name is never dropped without a word.
import { onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { afterPress } from '../Field/validity'
import Input from '../Input/Input.vue'
import { errorText } from '../submit'

const props = defineProps<{
  /** What it is called now; empty for a new one. */
  value: string
  /** What was typed so far, and what is wrong with it. The tree keeps it. */
  draft: Draft
  /** Its accessible name. */
  label: string
  check: ((name: string) => string | undefined) | undefined
  save: (name: string) => unknown
}>()
const emit = defineEmits<{
  /** Over: `true` when the keyboard ended it, and the focus goes back to the row. */
  over: [byKey: boolean]
}>()
const { t } = useI18n()
const uid = useId()
const field = useTemplateRef<InstanceType<typeof Input>>('field')
const saving = ref(false)
const reason = useTemplateRef<HTMLElement>('reason')
watch(reason, (element) => element?.scrollIntoView?.({ block: 'nearest' }))
let left = false

function begin(): void {
  left = false
  const input = field.value?.input
  // Shown again with its folder, it waits: the focus is on the folder.
  if (!input || props.draft.begun) return
  props.draft.begun = true
  input.focus({ preventScroll: true })
  // The ending of a file stays: "Rent 2026.pdf" is renamed up to the dot.
  const stem = /^(.+)\.[a-z0-9]{2,4}$/i.exec(props.value)?.[1] ?? props.value
  input.setSelectionRange(0, stem.length)
}
onMounted(begin)
// Asked for again by the press that left it: the tree has another draft by the time that press has landed, and it goes on in the same field.
watch(() => props.draft, begin, { flush: 'post' })

function leave(byKey: boolean): void {
  if (left) return
  left = true
  emit('over', byKey)
}
async function finish(byKey: boolean): Promise<void> {
  if (left || saving.value) return
  const { draft } = props
  const text = draft.name.trim()
  if (text === '' || text === props.value) return leave(byKey)
  const why = props.check?.(text)
  // The reason makes the row higher: the press that went on lands first.
  if (why !== undefined) return byKey ? void (draft.why = why) : afterPress(() => { if (!left && draft.name.trim() === text) draft.why = why })
  draft.why = undefined
  saving.value = true
  try {
    await props.save(text)
    // Whoever has gone on meanwhile keeps the focus.
    leave(byKey && mine())
  } catch (failure) {
    draft.why = errorText(failure, t)
  } finally {
    saving.value = false
  }
}
const mine = (): boolean => document.activeElement === document.body || document.activeElement === field.value?.input
/** Gone on, not only to another window. */
function onBlur(): void {
  if (document.activeElement === field.value?.input) return
  // Without a new name its row goes, or gets lower: the press that went on lands first.
  if (['', props.value].includes(props.draft.name.trim())) return afterPress(() => { if (document.activeElement !== field.value?.input) void finish(false) })
  void finish(false)
}
function onKeydown(event: KeyboardEvent): void {
  // Every key is the field's own here, none the tree's or the page's.
  event.stopPropagation()
  if (event.isComposing) return
  if (event.key === 'Enter') { event.preventDefault(); void finish(true) }
  if (event.key === 'Escape') { event.preventDefault(); leave(true) }
}
function type(text: string | null): void {
  Object.assign(props.draft, { name: text ?? '', why: undefined })
}
</script>

<template>
  <span class="ui-tree-name" @keydown="onKeydown" @click.stop @dblclick.stop @pointerdown.stop>
    <Input ref="field" size="sm" name="name" autocomplete="off" spellcheck="false" :model-value="draft.name" :aria-label="label" :aria-invalid="draft.why !== undefined || undefined" :aria-describedby="draft.why === undefined ? undefined : `${uid}-why`" :readonly="saving" :loading="saving" @update:model-value="type" @blur="onBlur" />
    <span v-if="draft.why" ref="reason" :id="`${uid}-why`" class="ui-tree-name__why" role="alert">{{ draft.why }}</span>
  </span>
</template>

<style scoped>
/* The text stands where the label stood; the field begins a little before it. */
.ui-tree-name { --ui-control-px: var(--ui-space-1); position: relative; z-index: 2; flex: 1; min-width: 0; display: block; margin-inline-start: calc(-1 * var(--ui-space-1) - var(--ui-border-width)); }
/* The rows below make room for it: the name that is taken stands in one of them. */
.ui-tree-name__why { display: block; padding: var(--ui-space-1) var(--ui-control-px) var(--ui-space-2); color: var(--ui-danger); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); white-space: normal; }
</style>
