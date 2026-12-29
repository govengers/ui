<script setup lang="ts">
// Textarea: multi-line text that grows with its content through CSS `field-sizing` (no JS), from
// `rows` lines up to `maxRows`, then scrolls; whoever wants to see more pulls it larger. Takes id,
// describedby, invalid and required from a surrounding Field. The root is the native element.
import { ref } from 'vue'
import { useControl, useReset, useTextRules } from '../Field/field'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  modelValue?: string | null | undefined
  name?: string | undefined
  /** The height it starts with, in lines. */
  rows?: number | undefined
  /** The height it grows to on its own, in lines. */
  maxRows?: number | undefined
  placeholder?: string | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  size?: 'sm' | 'md' | 'lg' | undefined
  /** Most characters: counted in the Field, nothing is cut off. */
  limit?: number | undefined
}>(), { modelValue: '', rows: 3, maxRows: 12, size: 'md' })

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const textarea = ref<HTMLTextAreaElement | null>(null)
const { native, box } = useControl()
const checkText = useTextRules(textarea, () => props.limit)
useReset(() => textarea.value?.form, () => { if (textarea.value) textarea.value.value = props.modelValue ?? '' })

function onInput(): void {
  checkText()
  emit('update:modelValue', textarea.value!.value)
}

/**
 * Ctrl or Cmd with Enter sends the form: Enter alone breaks the line. Whoever wants the key for something
 * else prevents it. As Enter in an Input it presses the first submit button: what holds that one back,
 * disabled or busy, holds this back, too.
 */
function send(event: KeyboardEvent): void {
  const form = textarea.value?.form
  if (!form || !(event.ctrlKey || event.metaKey) || event.isComposing || event.defaultPrevented) return
  event.preventDefault()
  event.stopPropagation()
  if (event.repeat) return
  const button = [...form.elements].find((element): element is HTMLButtonElement => (element as HTMLButtonElement).type === 'submit')
  if (button) button.click()
  else form.requestSubmit()
}

defineExpose({ focus: () => textarea.value?.focus(), select: () => textarea.value?.select() })
</script>

<template>
  <textarea
    ref="textarea"
    v-bind="{ ...native, ...box }"
    class="ui-textarea ui-control"
    :style="{ '--ui-textarea-rows': rows, '--ui-textarea-max': Math.max(rows, maxRows) }"
    :data-size="size"
    :name="name"
    :rows="rows"
    :value="modelValue ?? ''"
    :placeholder="placeholder"
    :disabled="disabled"
    :readonly="readonly"
    @input="onInput"
    @keydown.enter="send"
  />
</template>

<style scoped>
.ui-textarea {
  /* One line is as high as an Input: what the line leaves of the height, half above and half below. */
  --_pad: max(var(--ui-space-1), calc((var(--_h) - 1lh) / 2 - var(--ui-border-width)));
  --_h: var(--ui-control-h);
  --_box: calc(2 * var(--_pad) + 2 * var(--ui-border-width));
  display: block;
  width: 100%;
  /* `rows` lines plus padding and border: field-sizing ignores the rows attribute. */
  min-height: calc(var(--ui-textarea-rows) * 1lh + var(--_box));
  /* And half a line: one that is cut through says that it goes on, where no scrollbar shows (a phone). The
     text runs on under the padding, so that much of the half is there already. */
  max-height: calc(var(--ui-textarea-max) * 1lh + var(--_box) + max(0rem, 0.5lh - var(--_pad)));
  padding: var(--_pad) var(--ui-control-px);
  field-sizing: content;
  resize: vertical;
}
/* The line that is cut may be an empty one: a shade at the foot, too, until the end is reached. It
   lies behind the text, and the ground, the border and the ring stay whole. */
@supports (animation-timeline: scroll(self)) {
  .ui-textarea {
    background-image: linear-gradient(to top, color-mix(in srgb, var(--ui-ink) 16%, transparent), transparent);
    background-position: bottom;
    background-repeat: no-repeat;
    background-size: 100% 0;
    animation: ui-textarea-more 1ms linear both;
    animation-timeline: scroll(self block);
    animation-range: calc(100% - 2rem) 100%;
  }
}
@keyframes ui-textarea-more { from { background-size: 100% 2rem; } }
.ui-textarea[data-size="sm"] { --_h: var(--ui-control-h-sm); }
.ui-textarea[data-size="lg"] { --_h: var(--ui-control-h-lg); }
/* Pulled larger or smaller by hand: the browser writes the height into the style, and it holds. A
   line-height of the page is none. */
.ui-textarea:is([style^="height:"], [style*=" height:"]) { max-height: none; }
.ui-textarea:disabled, .ui-textarea[rows="1"] { resize: none; }
/* The corner to pull. The browser draws its own over the border of a round box: two lines further in, in the
   look's ink. On a touch screen a drawn one would not show at all. */
@media (pointer: fine) {
  .ui-textarea::-webkit-resizer {
    background: linear-gradient(var(--_turn, 135deg), transparent 48%, var(--ui-muted) 48% 55%, transparent 55% 70%, var(--ui-muted) 70% 77%, transparent 77%) var(--_side, 0) 0 / 0.625rem 0.625rem no-repeat;
  }
  [dir="rtl"] .ui-textarea { --_turn: 225deg; --_side: 100%; }
}
</style>
