<script setup lang="ts">
// BoardNew: a card written where it will stand. Enter makes it and the field is free for the next one;
// Escape closes it and keeps what was written, leaving it empty closes it, too (newcards.ts).
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Field from '../../Field/Field.vue'
import { afterPress } from '../../Field/validity'
import Textarea from '../../Textarea/Textarea.vue'

defineProps<{
  /** The field's name: "New repair in On the stand". */
  label: string
  placeholder: string
  problem?: string | undefined
}>()
const title = defineModel<string>({ required: true })
/** `back`: the focus belongs to what opened it. */
const emit = defineEmits<{ add: []; close: [back: boolean] }>()

const { t } = useI18n()
const form = ref<HTMLFormElement | null>(null)
const field = ref<InstanceType<typeof Textarea> | null>(null)
onMounted(() => field.value?.focus())

function add(): void {
  field.value?.focus()
  emit('add')
}
function onEnter(event: KeyboardEvent): void {
  if (event.isComposing) return
  event.preventDefault()
  add()
}
function onFocusout(event: FocusEvent): void {
  const next = event.relatedTarget as Element | null
  // The window lost the focus, not the field; and the plus closes it by itself.
  if (title.value.trim() !== '' || !document.hasFocus() || form.value?.contains(next) || next?.closest('[data-board-new]')) return
  // The cards below move up into its place: the press on one of them lands first.
  afterPress(() => { if (title.value.trim() === '' && !form.value?.contains(document.activeElement)) emit('close', false) })
}
</script>

<template>
  <form ref="form" class="ui-board__new" novalidate @submit.prevent="add" @keydown.esc.stop.prevent="emit('close', true)" @focusout="onFocusout">
    <Field :label="label" hide-label :error="problem">
      <Textarea ref="field" v-model="title" name="title" :rows="2" :placeholder="placeholder" @keydown.enter.exact="onEnter" />
    </Field>
    <div class="ui-board__send">
      <Button type="submit" size="sm" variant="primary" data-action="create">{{ t('ui.create') }}</Button>
      <Button size="sm" variant="ghost" @click="emit('close', true)">{{ t('ui.close') }}</Button>
    </div>
  </form>
</template>

<style scoped>
.ui-board__new { flex: none; margin-block: var(--ui-space-2) var(--ui-space-1); font-size: var(--ui-text-sm); }
.ui-board__send { display: flex; gap: var(--ui-space-2); margin-block-start: var(--ui-space-2); }
</style>
