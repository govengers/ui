<script setup lang="ts">
// The field in a group of the list for a new issue: Enter creates it and is free for the next one,
// Escape closes it, and so does leaving it empty, but not before the server has answered: a title that was
// refused comes back into the field, or, when the next one is being written there, stands under it until
// somebody has decided.
import { onMounted, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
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
const missed = ref<{ title: string; why: string; given: IssuePatch }[]>([])
/** So many have no answer yet. */
let pending = 0
/** It was to close meanwhile. */
let closing = false
const root = useTemplateRef<HTMLElement>('root')
onMounted(() => {
  root.value?.querySelector('input')?.focus()
  // The row knows how much of the list its head and its sums cover, the field does not.
  root.value?.closest('tr')?.scrollIntoView({ block: 'nearest' })
})
function add(event: KeyboardEvent): void {
  // Enter that ends a word of an input method is not the Enter of the field.
  if (event.isComposing) return
  event.preventDefault()
  const text = title.value.trim()
  if (text === '') return
  title.value = ''
  refused.value = ''
  closing = false
  void send(text, props.given)
}
async function send(text: string, given: IssuePatch): Promise<void> {
  pending += 1
  try {
    await create(text, { ...given, ...(props.first === undefined ? {} : { position: props.first.position - 1024 }) })
  } catch (failure) {
    const why = errorText(failure, t)
    // The field is taken, or it stands in another group by now.
    if (title.value !== '' || JSON.stringify(given) !== JSON.stringify(props.given)) return void missed.value.push({ title: text, why, given })
    title.value = text
    refused.value = why
  } finally {
    pending -= 1
    if (closing || !root.value?.contains(document.activeElement)) leave()
  }
}
/** Decided: sent once more, or let go. */
function settle(at: number, again: boolean): void {
  const [one] = missed.value.splice(at, 1)
  root.value?.querySelector('input')?.focus()
  if (again) void send(one!.title, one!.given)
}
function close(): void {
  closing = pending > 0
  if (missed.value.length === 0 && !closing) emit('close')
}
/** The focus is somewhere else. */
function leave(): void {
  if (title.value.trim() === '') close()
}
</script>

<template>
  <span ref="root" class="new" @focusout="!root?.contains($event.relatedTarget as Node | null) && leave()">
    <Input v-model="title" name="new-title" size="sm" :aria-label="t('projects.board.newTitle')" :placeholder="t('projects.board.newTitle')" :aria-invalid="refused !== '' || undefined" data-action="createIssue" @keydown.enter="add" @keydown.esc.stop.prevent="close" />
    <span v-if="refused" class="refused" role="alert">{{ refused }}</span>
    <span v-for="(one, at) in missed" :key="one.title" class="missed">
      <span class="refused" role="alert">{{ t('projects.board.notCreated', { title: one.title, why: one.why }) }}</span>
      <Button size="sm" @click="settle(at, true)">{{ t('ui.retry') }}</Button>
      <Button size="sm" variant="ghost" @click="settle(at, false)">{{ t('ui.discard') }}</Button>
    </span>
  </span>
</template>

<style scoped>
.new { display: grid; gap: var(--ui-space-1); width: 100%; }
.missed { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1) var(--ui-space-2); }
.refused { color: var(--ui-danger); font-size: var(--ui-text-xs); white-space: normal; }
</style>
