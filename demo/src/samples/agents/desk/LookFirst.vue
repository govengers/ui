<script setup lang="ts">
// The one thing in a request that is not like the others, named in a few words. It stands before everything that can be nodded through.
import Icon from '../../../../../ui/Icon/Icon.vue'

defineProps<{ title: string }>()
</script>

<template>
  <section class="look">
    <h3><Icon name="triangle-exclamation-point" size="sm" />{{ title }}</h3>
    <slot />
  </section>
</template>

<style scoped>
.look { padding: var(--ui-space-4); border-radius: var(--ui-radius-card); background: var(--ui-surface-2); }
h3 { margin: 0 0 var(--ui-space-2); display: flex; align-items: center; gap: var(--ui-space-2); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); color: var(--ui-warning-ink); }
</style>
