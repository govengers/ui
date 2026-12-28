<script setup lang="ts">
// FormRow: fields that belong together side by side, postal code and town. As wide as what goes into
// them, not one long ladder; below each other only where there is no room at all.
defineProps<{
  /** The columns in CSS: `7rem 1fr`. Without it they share the width equally. */
  split?: string | undefined
}>()
</script>

<template>
  <div class="ui-form-row" :style="{ '--ui-form-split': split }"><slot /></div>
</template>

<style scoped>
.ui-form-row { display: grid; grid-template-columns: var(--ui-form-split, repeat(auto-fit, minmax(min(11rem, 100%), 1fr))); gap: var(--ui-space-4) var(--ui-space-3); align-items: start; }
.ui-form-row > :slotted(*) { min-width: 0; }
</style>
