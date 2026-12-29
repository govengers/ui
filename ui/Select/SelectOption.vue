<script setup lang="ts">
// SelectOption: one <option> of a Select. Its text is the label alone; the hint and the note are drawn by
// the style sheet. The system's list draws nothing: there hint and note stand behind the label, in the `label`
// attribute, so that somebody with a phone chooses by the same words. Of the chosen one the closed field
// shows that, too: there the note goes, unless it says why it cannot be chosen.
import { computed } from 'vue'
import Icon from '../Icon/Icon.vue'
import type { ListOption } from '../listbox'

const props = defineProps<{ option: ListOption; chosen: boolean; /** Others in the list have an icon: the words stand below theirs. */ indent: boolean; /** The list is the system's. */ plain: boolean }>()

const line = computed(() => {
  const { label, hint, note, disabled } = props.option
  const more = [hint, (disabled || !props.chosen) && note].filter(Boolean)
  return props.plain && more.length > 0 ? [label, ...more].join(', ') : undefined
})

/** In the drawn list the row under the pointer is the one the keys go on from. */
function hover(event: PointerEvent): void {
  const row = event.currentTarget as HTMLOptionElement
  if (!row.disabled && document.activeElement !== row) row.focus({ preventScroll: true })
}
</script>

<template>
  <option class="ui-select-option" :value="option.value" :label="line" :disabled="option.disabled" :data-note="option.note" :data-hint="option.hint" :data-indent="(indent && !option.icon) || undefined" @pointermove="hover">
    <Icon v-if="option.icon" :name="option.icon" class="ui-select-option__icon" :data-tone="option.tone" />{{ option.label }}<Icon v-if="chosen" name="check" size="sm" class="ui-select-option__check" />
  </option>
</template>

<style scoped>
/* The system's list takes none of this. */
@media (hover: hover) and (pointer: fine) {
  @supports (appearance: base-select) {
    .ui-select-option {
      /* Words, hint, check. The check has its place in every row, or the hints would not end on one line. */
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto var(--ui-icon-sm);
      align-content: center;
      align-items: center;
      gap: 0 var(--ui-space-2);
      min-height: var(--ui-control-h);
      padding: var(--ui-space-1) var(--ui-space-2);
      border-radius: max(var(--ui-radius-sm), calc(var(--ui-radius-card) - var(--ui-space-1) - var(--ui-border-width)));
      color: var(--ui-ink);
      font-weight: var(--ui-weight-normal);
      line-height: var(--ui-leading-tight);
      white-space: normal;
      overflow-wrap: anywhere;
      cursor: pointer;
    }
    .ui-select-option:has(> .ui-select-option__icon) { grid-template-columns: auto minmax(0, 1fr) auto var(--ui-icon-sm); }
    .ui-select-option[hidden] { display: none; }
    .ui-select-option::checkmark { display: none; }
    .ui-select-option[data-indent] { padding-inline-start: calc(var(--ui-icon-md) + 2 * var(--ui-space-2)); }
    .ui-select-option__icon { grid-column: 1; grid-row: 1; color: var(--ui-muted); }
    .ui-select-option__icon[data-tone="info"] { color: var(--ui-info); }
    .ui-select-option__icon[data-tone="success"] { color: var(--ui-success); }
    .ui-select-option__icon[data-tone="warning"] { color: var(--ui-warning); }
    .ui-select-option__icon[data-tone="danger"] { color: var(--ui-danger); }
    .ui-select-option__check { grid-column: -2; grid-row: 1; color: var(--ui-accent); }
    .ui-select-option::before { grid-column: -3; grid-row: 1; content: attr(data-hint); color: var(--ui-muted); font-size: var(--ui-text-sm); }
    .ui-select-option:not([data-hint])::before { content: none; }
    .ui-select-option[data-note]::after { grid-column: 1 / -1; grid-row: 2; content: attr(data-note); color: var(--ui-muted); font-size: var(--ui-text-sm); }

    .ui-select-option:has(> .ui-select-option__icon)::after { grid-column-start: 2; }

    .ui-select-option:checked { background: var(--ui-selected); color: var(--ui-on-selected); }
    /* For the keys a ring. After a press the ground is enough; the outline then shows in forced colours only, which drop the ground. */
    .ui-select-option:focus { background: var(--ui-surface-2); outline: 2px solid transparent; outline-offset: -2px; }
    .ui-select-option:focus-visible { outline-color: var(--ui-focus); }
    .ui-select-option:checked:is(:focus, :focus-visible) { background: color-mix(in srgb, var(--ui-selected) 96%, var(--ui-ink)); }
    .ui-select-option:disabled { color: var(--ui-muted); cursor: not-allowed; }
  }
}
</style>
