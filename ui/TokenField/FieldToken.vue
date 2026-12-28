<script setup lang="ts">
// FieldToken: one chosen value in a TokenField, with its X. Some records have it and others not: it is
// dashed, and a press on its words gives it to all.
import { useI18n } from 'vue-i18n'
import Icon from '../Icon/Icon.vue'
import type { ListOption } from '../listbox'
import OptionFace from '../OptionList/OptionFace.vue'

defineProps<{
  option: ListOption
  partly: boolean
  /** Without its X. */
  locked: boolean
  /** It was typed again: here it is. */
  again: boolean
}>()
const emit = defineEmits<{ remove: []; all: []; move: [event: KeyboardEvent] }>()

const { t } = useI18n()
</script>

<template>
  <li class="ui-field-token" :class="{ 'ui-changed': again }" :data-partly="partly || undefined" :data-value="option.value">
    <OptionFace :option="option" />
    <button v-if="partly && !locked" type="button" class="ui-field-token__all" tabindex="-1" :title="t('ui.tokenAll')" :aria-label="`${option.label}, ${t('ui.tokenAll')}`" @mousedown.prevent @click="emit('all')">{{ option.label }}</button>
    <span v-else class="ui-field-token__words" :title="option.label">{{ option.label }}</span>
    <button v-if="!locked" type="button" class="ui-field-token__remove" tabindex="-1" :aria-label="t('ui.removeFile', { name: option.label })" @mousedown.prevent @click="emit('remove')" @keydown="emit('move', $event)">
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
  max-width: 100%;
  height: var(--_token);
  padding-inline-start: var(--ui-space-2);
  background: color-mix(in srgb, var(--ui-ink) 8%, transparent);
  border: var(--ui-border-width) solid transparent;
  border-radius: max(var(--ui-radius-sm), calc(var(--ui-radius-control) - var(--ui-space-1)));
  color: var(--ui-ink);
  font-size: var(--ui-text-sm);
  cursor: default;
  --ui-icon-md: var(--ui-icon-sm);
  --ui-option-face: calc(var(--_token) - var(--ui-space-2));
}
.ui-field-token:has(> .ui-option-face) { padding-inline-start: var(--ui-space-1); }
.ui-field-token[data-partly] { background: none; border: var(--ui-border-width) dashed var(--ui-border-strong); color: var(--ui-muted); }
.ui-field-token__words, .ui-field-token__all { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ui-field-token__all { padding: 0; background: none; border: 0; color: inherit; font: inherit; }
/* Without its X the words end as they begin. */
.ui-field-token > :last-child:not(button) { padding-inline-end: var(--ui-space-2); }

.ui-field-token__remove {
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
}
@media (hover: hover) {
  .ui-field-token__remove:hover, .ui-field-token__all:hover { color: var(--ui-ink); }
}
/* The ring is the token's: it is what Backspace takes away. */
.ui-field-token__remove:focus-visible { outline: 0; }
.ui-field-token:has(> .ui-field-token__remove:focus-visible) { outline: 2px solid var(--ui-focus); outline-offset: 0; }
</style>
