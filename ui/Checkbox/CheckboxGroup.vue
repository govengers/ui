<script setup lang="ts">
// CheckboxGroup: a Checkbox for each option over one array, and with `all` one above them that says
// how it stands (all, some, none) and ticks or clears those that can be. Stands in a `Field group`.
import { computed } from 'vue'
import Checkbox from './Checkbox.vue'

type Value = string | number

const props = defineProps<{
  /** The values that are ticked. */
  modelValue: readonly Value[]
  options: readonly { value: Value; label: string; description?: string | undefined; disabled?: boolean | undefined }[]
  /** The words of a box above the others that ticks or clears them together: "All papers". */
  all?: string | undefined
  size?: 'sm' | 'md' | undefined
  disabled?: boolean | undefined
  name?: string | undefined
}>()

const emit = defineEmits<{ 'update:modelValue': [value: Value[]] }>()

// What cannot be changed keeps its state and does not count for the box above, unless nothing can.
const free = computed(() => props.options.filter(option => !option.disabled).map(option => option.value))
const counted = computed(() => (free.value.length > 0 ? free.value : props.options.map(option => option.value)))
const ticked = computed(() => counted.value.filter(value => props.modelValue.includes(value)).length)
const every = computed(() => ticked.value === counted.value.length)

/** Some or none: tick the rest; all: clear them. In the order of the options, so that the same choice is the same array. */
function toggleAll(): void {
  const next = new Set(every.value ? props.modelValue.filter(value => !free.value.includes(value)) : [...props.modelValue, ...free.value])
  emit('update:modelValue', inOrder(next))
}
function inOrder(chosen: ReadonlySet<Value>): Value[] {
  const known = props.options.map(option => option.value)
  // A value without an option (one that is not offered any more) is not this group's to drop.
  return [...known.filter(value => chosen.has(value)), ...props.modelValue.filter(value => chosen.has(value) && !known.includes(value))]
}
</script>

<template>
  <div class="ui-checkbox-group" :data-all="Boolean(all) || undefined" :data-size="size">
    <Checkbox v-if="all && options.length > 0" class="ui-checkbox-group__all" :label="all" :size="size" :model-value="every" :indeterminate="ticked > 0 && !every" :disabled="disabled || free.length === 0" @update:model-value="toggleAll" />
    <Checkbox
      v-for="option in options"
      :key="option.value"
      :model-value="[...modelValue]"
      :value="option.value"
      :label="option.label"
      :description="option.description"
      :size="size"
      :disabled="disabled || option.disabled"
      :name="name"
      @update:model-value="value => emit('update:modelValue', inOrder(new Set(value as Value[])))"
    />
  </div>
</template>

<style scoped>
.ui-checkbox-group { --_in: calc(var(--ui-space-5) + var(--ui-space-3)); display: flex; flex-direction: column; }
.ui-checkbox-group[data-size="sm"] { --_in: var(--ui-space-6); }
/* What the box above stands for begins under its words. */
.ui-checkbox-group[data-all] > :not(.ui-checkbox-group__all) { margin-inline-start: var(--_in); }
</style>
