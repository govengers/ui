<script setup lang="ts">
// Everything a person may set about how the site looks: the panel in the bar, the sheet on phones.
import SegmentedControl from '../../../../ui/SegmentedControl/SegmentedControl.vue'
import { choose, density, motion, theme } from '../appearance'
import LookChoice from './LookChoice.vue'

const themes = [{ value: 'auto', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }] as const
const densities = [{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }] as const
const motions = [{ value: 'system', label: 'System' }, { value: 'full', label: 'Full' }, { value: 'reduced', label: 'Reduced' }] as const
</script>

<template>
  <form class="appearance" @submit.prevent>
    <LookChoice label="Look" />
    <div class="rest">
      <span aria-hidden="true">Theme</span><SegmentedControl size="sm" label="Theme" :options="themes" :model-value="theme" @update:model-value="choose({ theme: $event })" />
      <span aria-hidden="true">Density</span><SegmentedControl size="sm" label="Density" :options="densities" :model-value="density" @update:model-value="choose({ density: $event })" />
      <span aria-hidden="true">Motion</span><SegmentedControl size="sm" label="Motion" :options="motions" :model-value="motion" @update:model-value="choose({ motion: $event })" />
    </div>
  </form>
</template>

<style scoped>
.appearance { display: grid; gap: var(--ui-space-4); }
.rest { display: grid; grid-template-columns: auto auto; align-items: center; justify-content: space-between; gap: var(--ui-space-2) var(--ui-space-4); padding-block-start: var(--ui-space-4); border-block-start: var(--ui-border-width) solid var(--ui-divider); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.rest > :nth-child(even) { justify-self: end; }
</style>
