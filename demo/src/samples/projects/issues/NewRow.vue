<script setup lang="ts">
// The field in a group of the list for a new issue: Enter creates it and is free for the next one,
// Escape closes it, and so does leaving it empty.
import { onMounted, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Input from '../../../../../ui/Input/Input.vue'
import { errorText } from '../../../../../ui/submit'
import type { IssuePatch } from '../commands'
import type { Issue } from '../model'
import { useNewHere } from './newHere'

const props = defineProps<{ /** What the group says about it. */ given: IssuePatch; /** The issue it is to stand before. */ first?: Issue | undefined }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const create = useNewHere()

const title = ref('')
const refused = ref('')
const root = useTemplateRef<HTMLElement>('root')
onMounted(() => {
  root.value?.querySelector('input')?.focus()
  // The row knows how much of the list its head and its sums cover, the field does not.
  root.value?.closest('tr')?.scrollIntoView({ block: 'nearest' })
})
async function add(): Promise<void> {
  const text = title.value.trim()
  if (text === '') return
  title.value = ''
  refused.value = ''
  try {
    await create(text, { ...props.given, ...(props.first === undefined ? {} : { position: props.first.position - 1024 }) })
  } catch (failure) {
    refused.value = errorText(failure, t)
    if (title.value === '') title.value = text
  }
}
function left(event: FocusEvent): void {
  if (title.value.trim() === '' && !root.value?.contains(event.relatedTarget as Node | null)) emit('close')
}
</script>

<template>
  <span ref="root" class="new" @focusout="left">
    <Input v-model="title" name="new-title" size="sm" :aria-label="t('projects.board.newTitle')" :placeholder="t('projects.board.newTitle')" :aria-invalid="refused !== '' || undefined" data-action="createIssue" @keydown.enter.prevent="add" @keydown.esc.stop.prevent="emit('close')" />
    <span v-if="refused" class="refused" role="alert">{{ refused }}</span>
  </span>
</template>

<style scoped>
.new { display: grid; gap: var(--ui-space-1); width: 100%; }
.refused { color: var(--ui-danger); font-size: var(--ui-text-xs); white-space: normal; }
</style>
