<script setup lang="ts">
// BarList: ranked values as a list, each with a bar as long as its share of the largest. The numbers
// are text, the bar repeats them; with `to` a row's name is a link.
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'

const props = withDefaults(defineProps<{
  items: readonly { label: string; value: number; to?: RouteLocationRaw | undefined }[]
  /** Accessible name of the list. */
  label: string
  format?: ((value: number) => string) | undefined
}>(), { format: (value: number) => String(value) })

const largest = computed(() => Math.max(...props.items.map(item => item.value), 0) || 1)
</script>

<template>
  <ul class="ui-bar-list" :aria-label="label">
    <li v-for="item in items" :key="item.label" class="ui-bar-list__row">
      <RouterLink v-if="item.to" :to="item.to" class="ui-bar-list__name">{{ item.label }}</RouterLink>
      <span v-else class="ui-bar-list__name">{{ item.label }}</span>
      <span class="ui-bar-list__value">{{ format(item.value) }}</span>
      <span class="ui-bar-list__track" aria-hidden="true"><span class="ui-bar-list__bar" :style="{ width: `${(Math.max(item.value, 0) / largest) * 100}%` }" /></span>
    </li>
  </ul>
</template>

<style scoped>
.ui-bar-list { display: grid; gap: var(--ui-space-4); margin: 0; padding: 0; list-style: none; font-size: var(--ui-text-sm); }
.ui-bar-list__row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--ui-space-1) var(--ui-space-3); }
.ui-bar-list__name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ui-ink); }
.ui-bar-list__value { align-self: center; color: var(--ui-ink); font-weight: var(--ui-weight-medium); }
.ui-bar-list__track { grid-column: 1 / -1; height: var(--ui-space-2); background: var(--ui-surface-2); border-radius: min(var(--ui-radius-sm), var(--ui-space-1)); overflow: hidden; }
.ui-bar-list__bar { display: block; height: 100%; min-width: 2px; background: var(--ui-chart); border-radius: inherit; }
/* The link's target reaches the touch floor without moving the row. */
@media (pointer: coarse) { a.ui-bar-list__name { display: flex; align-items: center; min-height: var(--ui-touch-min); } }
</style>
