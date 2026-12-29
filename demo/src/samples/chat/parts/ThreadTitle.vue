<script setup lang="ts">
// What a thread is called: the first sentence of its first message until somebody gives it a name. It is
// changed where it stands; Catch up and the search show the new one.
import { nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useCut } from '../../../../../ui/fit'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'
import Tooltip from '../../../../../ui/Tooltip/Tooltip.vue'
import { useAct } from '../act'
import { renameThread } from '../commands/decide'
import type { Id } from '../types'

const props = defineProps<{ thread: Id; title: string }>()
const emit = defineEmits<{ /** Changed, or left as it was. */ end: [] }>()
const { t } = useI18n()
const { act } = useAct()

const editing = ref(false)
const text = ref('')
const field = useTemplateRef<InstanceType<typeof Input>>('field')
const button = useTemplateRef<HTMLButtonElement>('button')
const cut = useCut(useTemplateRef<HTMLElement>('words'))
async function edit(): Promise<void> {
  text.value = props.title
  editing.value = true
  await nextTick()
  const input = (field.value?.$el as HTMLElement | undefined)?.querySelector('input')
  input?.focus()
  input?.select()
}
async function end(save: boolean, back = true): Promise<void> {
  if (!editing.value) return
  editing.value = false
  const title = text.value.trim()
  if (save && title !== props.title) await act(title === '' ? t('chat.thread.unnamed') : t('chat.thread.named', { title }), () => renameThread({ thread: props.thread, title }))
  await nextTick()
  if (back) button.value?.focus()
  emit('end')
}
defineExpose({ edit })
/** Enter while a word is being composed belongs to the word. */
const enter = (event: KeyboardEvent): void => { if (!event.isComposing) void end(true) }
</script>

<template>
  <Input v-if="editing" ref="field" v-model="text" class="field" size="sm" name="threadTitle" :aria-label="t('chat.thread.name')" :maxlength="80" data-action="renameThread" @keydown.enter.prevent="enter" @keydown.escape.prevent.stop="end(false)" @blur="end(true, false)" />
  <button v-else ref="button" type="button" class="title" @click="edit"><span ref="words" class="words">{{ title }}</span><Icon name="pencil" size="sm" /><Tooltip :text="cut ? title : t('chat.thread.change')" :kind="cut ? 'label' : 'description'" /></button>
</template>

<style scoped>
.title { display: flex; align-items: center; gap: var(--ui-space-1); max-width: 100%; padding: 0; border: 0; border-radius: var(--ui-radius-sm); background: none; color: inherit; font: inherit; text-align: start; cursor: text; }
.words { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.title > .ui-icon { flex: none; color: var(--ui-muted); }
.field { width: 100%; font-weight: var(--ui-weight-normal); }
/* The sign comes when the pointer is near and takes no room from the words before that. */
@media (hover: hover) and (pointer: fine) {
  .title > .ui-icon { display: none; }
  .title:is(:hover, :focus-visible) > .ui-icon { display: block; }
}
@media (pointer: coarse) { .title { position: relative; } .title::after { content: ""; position: absolute; inset: calc(var(--ui-space-3) * -1) 0 calc(var(--ui-space-2) * -1); } }
</style>
