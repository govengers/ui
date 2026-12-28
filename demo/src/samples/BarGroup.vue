<script setup lang="ts" generic="Value extends string">
// A named group of radios in the bar's panels and in its sheet on phones.
import { useId } from 'vue'
import RadioGroup from '../../../ui/RadioGroup/RadioGroup.vue'

defineProps<{ title: string; name: string; options: { value: Value; label: string; description?: string }[] }>()
const model = defineModel<Value>({ required: true })
const id = useId()
</script>

<template>
  <section>
    <h2 :id="id">{{ title }}</h2>
    <RadioGroup :model-value="model" :name="name" :options="options" role="radiogroup" :aria-labelledby="id" @update:model-value="model = $event as Value" />
  </section>
</template>

<style scoped>
h2 { margin: var(--ui-space-2) 0 var(--ui-space-1); color: var(--ui-muted); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-medium); }
</style>
