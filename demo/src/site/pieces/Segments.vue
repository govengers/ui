<script setup lang="ts" generic="Value extends string">
// A few values beside each other, one of them on: radios, so the arrow keys move the choice.
import { useId } from 'vue'

defineProps<{ label: string; options: readonly { value: Value; label: string; title?: string }[]; small?: boolean }>()
const model = defineModel<Value | undefined>({ required: true })
const name = useId()
</script>

<template>
  <fieldset class="segments" :data-small="small || undefined">
    <legend class="ui-visually-hidden">{{ label }}</legend>
    <label v-for="option in options" :key="option.value" :title="option.title">
      <input v-model="model" class="ui-visually-hidden" type="radio" :name="name" :value="option.value">
      <span>{{ option.label }}</span>
    </label>
  </fieldset>
</template>

<style scoped>
.segments { display: inline-flex; min-width: 0; margin: 0; padding: 0; border: var(--ui-border-width) solid var(--ui-border-strong); border-radius: var(--ui-radius-control); background: var(--ui-surface); }
label { position: relative; display: grid; min-width: 0; cursor: pointer; }
span { display: grid; place-items: center; min-height: calc(var(--ui-control-h-sm) - 2 * var(--ui-border-width)); padding-inline: var(--ui-space-3); border-radius: max(0px, calc(var(--ui-radius-control) - var(--ui-border-width))); color: var(--ui-ink-2); font-size: var(--ui-text-sm); white-space: nowrap; }
.segments[data-small] span { padding-inline: var(--ui-space-2); }
@media (hover: hover) { label:hover span { background: var(--ui-surface-2); } }
label:has(:checked) span { background: var(--ui-selected); color: var(--ui-on-selected); font-weight: var(--ui-weight-semibold); }
label:has(:focus-visible) span { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
@media (forced-colors: active) { label:has(:checked) span { background: SelectedItem; color: SelectedItemText; } }
</style>
