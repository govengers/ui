<script setup lang="ts">
// The name of a node while it is typed: in the place of the label, saved with Enter or by going on, left
// with Escape. When it does not go through, what was typed stays and the reason stands under it.
import { onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Input from '../Input/Input.vue'
import { errorText } from '../submit'

const props = defineProps<{
  /** What it is called now; empty for a new one. */
  value: string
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
const name = ref(props.value)
const error = ref<string>()
const saving = ref(false)
const reason = useTemplateRef<HTMLElement>('reason')
watch(reason, (element) => element?.scrollIntoView?.({ block: 'nearest' }))
let left = false

onMounted(() => {
  const input = field.value?.input
  if (!input) return
  input.focus({ preventScroll: true })
  // The ending of a file stays: "Rent 2026.pdf" is renamed up to the dot.
  const stem = /^(.+)\.[a-z0-9]{2,4}$/i.exec(props.value)?.[1] ?? props.value
  input.setSelectionRange(0, stem.length)
})

function leave(byKey: boolean): void {
  if (left) return
  left = true
  emit('over', byKey)
}
async function finish(byKey: boolean): Promise<void> {
  if (left || saving.value) return
  const text = name.value.trim()
  if (text === '' || text === props.value) return leave(byKey)
  const why = props.check?.(text)
  // Gone on with a name that does not do: it stays as it was.
  if (why !== undefined && !byKey) return leave(false)
  error.value = why
  if (why !== undefined) return
  saving.value = true
  try {
    await props.save(text)
    leave(byKey)
  } catch (failure) {
    error.value = errorText(failure, t)
  } finally {
    saving.value = false
  }
}
function onKeydown(event: KeyboardEvent): void {
  // Every key is the field's own here, none the tree's or the page's.
  event.stopPropagation()
  if (event.isComposing) return
  if (event.key === 'Enter') { event.preventDefault(); void finish(true) }
  if (event.key === 'Escape') { event.preventDefault(); leave(true) }
}
function type(text: string | null): void {
  name.value = text ?? ''
  error.value = undefined
}
</script>

<template>
  <span class="ui-tree-name" @keydown="onKeydown" @click.stop @dblclick.stop @pointerdown.stop>
    <Input ref="field" size="sm" name="name" autocomplete="off" spellcheck="false" :model-value="name" :aria-label="label" :aria-invalid="error !== undefined || undefined" :aria-describedby="error === undefined ? undefined : `${uid}-why`" :readonly="saving" :loading="saving" @update:model-value="type" @blur="finish(false)" />
    <span v-if="error" ref="reason" :id="`${uid}-why`" class="ui-tree-name__why" role="alert">{{ error }}</span>
  </span>
</template>

<style scoped>
/* The text stands where the label stood; the field begins a little before it. */
.ui-tree-name { --ui-control-px: var(--ui-space-1); position: relative; z-index: 2; flex: 1; min-width: 0; display: block; margin-inline-start: calc(-1 * var(--ui-space-1) - var(--ui-border-width)); }
/* Under the field and over the next row: no row moves for it. */
.ui-tree-name__why { position: absolute; inset-block-start: calc(100% + var(--ui-space-1)); inset-inline: 0; padding: var(--ui-space-2) var(--ui-control-px); border: var(--ui-border-width) solid var(--ui-raised-line); border-radius: var(--ui-radius-control); background: var(--ui-raised); box-shadow: var(--ui-shadow-md); color: var(--ui-danger); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); white-space: normal; }
</style>
