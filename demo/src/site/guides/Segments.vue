<script setup lang="ts" generic="Value extends string">
// A few values beside each other, one of them on: radios, so the arrow keys move the choice.
import { useId } from 'vue'

defineProps<{ label: string; options: readonly { value: Value; label: string }[] }>()
const model = defineModel<Value>({ required: true })
const name = useId()
</script>

<template>
  <fieldset class="segments">
    <legend class="ui-visually-hidden">{{ label }}</legend>
    <label v-for="option in options" :key="option.value">
      <input v-model="model" class="ui-visually-hidden" type="radio" :name="name" :value="option.value">
      <span>{{ option.label }}</span>
    </label>
  </fieldset>
</template>

<style scoped>
.segments { display: inline-flex; gap: 2px; min-width: 0; margin: 0; padding: 2px; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-control); background: var(--ui-surface); }
label { position: relative; display: grid; cursor: pointer; }
span { display: grid; place-items: center; min-height: calc(var(--ui-control-h) - 2 * (2px + var(--ui-border-width))); padding-inline: var(--ui-space-3); border-radius: max(0px, calc(var(--ui-radius-control) - 2px - var(--ui-border-width))); color: var(--ui-ink-2); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); white-space: nowrap; }
@media (hover: hover) { label:hover span { background: var(--ui-surface-2); } }
label:has(:checked) span { background: var(--ui-selected); color: var(--ui-on-selected); }
label:has(:focus-visible) span { outline: 2px solid var(--ui-focus); outline-offset: 1px; }
</style>
