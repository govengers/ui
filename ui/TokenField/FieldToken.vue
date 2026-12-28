<script setup lang="ts">
// FieldToken: one chosen value in a TokenField, with its X. Some records have it and others not: it is
// dashed, and a press on its words gives it to all. One that is on its way turns until it is there.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useCut } from '../fit'
import Icon from '../Icon/Icon.vue'
import type { ListOption } from '../listbox'
import OptionFace from '../OptionList/OptionFace.vue'

defineProps<{
  option: ListOption
  partly?: boolean | undefined
  /** Without its X. */
  locked?: boolean | undefined
  /** It was typed again: here it is. */
  again?: boolean | undefined
  /** The server makes it or looks it up: no value yet. */
  coming?: boolean | undefined
}>()
const emit = defineEmits<{ remove: []; all: []; move: [event: KeyboardEvent] }>()

const { t } = useI18n()
const words = ref<HTMLElement | null>(null)
const cut = useCut(words)
</script>

<template>
  <li class="ui-field-token" :class="{ 'ui-changed': again }" :data-partly="partly || undefined" :data-locked="locked || undefined" :data-coming="coming || undefined" :data-value="coming ? undefined : option.value">
    <OptionFace :option="option" small />
    <button v-if="partly && !locked" type="button" class="ui-field-token__all" tabindex="-1" :title="t('ui.tokenAll')" :aria-label="`${option.label}, ${t('ui.tokenAll')}`" @mousedown.prevent @click="emit('all')" @keydown="emit('move', $event)">{{ option.label }}</button>
    <span v-else ref="words" class="ui-field-token__words" :title="cut ? option.label : undefined">{{ option.label }}</span>
    <span v-if="coming" class="ui-field-token__wait"><Icon name="loader-circle" size="sm" busy /></span>
    <button v-else-if="!locked" type="button" class="ui-field-token__remove" tabindex="-1" :aria-label="t('ui.removeFile', { name: option.label })" @mousedown.prevent @click="emit('remove')" @keydown="emit('move', $event)">
      <Icon name="x" size="sm" />
    </button>
  </li>
</template>

<style scoped>
/* --_token: the height the field has for it. */
.ui-field-token {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-1);
  min-width: 0;
  /* Room for the caret behind a long one, or the text gets an empty line of its own. */
  max-width: calc(100% - var(--_caret) - var(--ui-space-1));
  height: var(--_token);
  padding-inline-start: var(--ui-space-2);
  background: color-mix(in srgb, var(--ui-ink) 8%, transparent);
  border: var(--ui-border-width) solid transparent;
  border-radius: max(var(--ui-radius-sm), calc(var(--ui-radius-control) - var(--ui-space-1)));
  color: var(--ui-ink);
  font-size: var(--ui-text-sm);
  cursor: default;
  --ui-icon-md: var(--ui-icon-sm);
  --ui-option-face: min(1.5rem, var(--_token) - var(--ui-space-1));
}
.ui-field-token:has(> .ui-option-face) { padding-inline-start: var(--ui-space-1); }
.ui-field-token[data-partly] { background: none; border: var(--ui-border-width) dashed var(--ui-border-strong); color: var(--ui-muted); }
.ui-field-token[data-coming] { color: var(--ui-muted); }
.ui-field-token__words, .ui-field-token__all { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ui-field-token__all { padding: 0; background: none; border: 0; color: inherit; font: inherit; }
/* To read: words with commas, as in any other field that is locked. Nothing can be done with one alone, and nothing is cut. */
.ui-field-token[data-locked] { max-width: 100%; height: auto; min-height: var(--_token); padding: 0; background: none; border-width: 0; font-size: inherit; }
.ui-field-token[data-locked]:not([data-partly]) { color: inherit; }
.ui-field-token[data-locked] > .ui-field-token__words { overflow: visible; overflow-wrap: anywhere; white-space: normal; }
.ui-field-token[data-locked]:not(:last-child) > .ui-field-token__words::after { content: ","; }

.ui-field-token__remove, .ui-field-token__wait {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  align-self: center;
  width: 1.5rem;
  height: var(--_token);
  margin: 0;
  padding: 0;
  background: none;
  border: 0;
  border-radius: inherit;
  color: var(--ui-muted);
}
/* A full target for a finger; the sign stays where it is. */
@media (pointer: coarse) {
  .ui-field-token__remove, .ui-field-token__all { height: var(--ui-touch-min); margin-block: calc((var(--_token) - var(--ui-touch-min)) / 2); }
  .ui-field-token__remove { width: var(--ui-touch-min); margin-inline: calc(-1 * var(--ui-space-3)) calc(-1 * var(--ui-space-1)); }
  .ui-field-token__all { min-width: var(--ui-touch-min); }
  /* To give it to all and to take it from all are two targets, side by side. */
  .ui-field-token__all + .ui-field-token__remove { margin-inline-start: 0; }
}
@media (hover: hover) {
  .ui-field-token__remove:hover, .ui-field-token__all:hover { color: var(--ui-ink); }
}
/* The ring is the token's: it is what Backspace takes away. */
.ui-field-token__all:focus-visible { outline-offset: 1px; border-radius: var(--ui-radius-sm); overflow: visible; }
.ui-field-token__remove:focus-visible { outline: 0; }
.ui-field-token:has(> .ui-field-token__remove:focus-visible) { outline: 2px solid var(--ui-focus); outline-offset: 0; }
</style>
