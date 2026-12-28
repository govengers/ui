<script setup lang="ts">
// Everything a person may set about how the site looks: the panel in the bar, the sheet on phones.
import Field from '../../../../ui/Field/Field.vue'
import Select from '../../../../ui/Select/Select.vue'
import { choose, density, motion, theme } from '../appearance'
import LookChoice from './LookChoice.vue'

const themes = [{ value: 'auto', label: 'As the system' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]
const densities = [{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]
const motions = [{ value: 'system', label: 'As the system' }, { value: 'full', label: 'All of it' }, { value: 'reduced', label: 'Only fades' }]
const set = (key: 'theme' | 'density' | 'motion', value: unknown): void => choose({ [key]: value })
</script>

<template>
  <form class="appearance" @submit.prevent>
    <LookChoice label="Look" />
    <div class="rest">
      <Field label="Theme"><Select name="theme" :options="themes" :model-value="theme" @update:model-value="set('theme', $event)" /></Field>
      <Field label="Density"><Select name="density" :options="densities" :model-value="density" @update:model-value="set('density', $event)" /></Field>
      <Field label="Motion"><Select name="motion" :options="motions" :model-value="motion" @update:model-value="set('motion', $event)" /></Field>
    </div>
  </form>
</template>

<style scoped>
.appearance { display: grid; gap: var(--ui-space-4); }
.rest { display: grid; grid-template-columns: repeat(auto-fit, minmax(7.5rem, 1fr)); gap: var(--ui-space-3); }
</style>
