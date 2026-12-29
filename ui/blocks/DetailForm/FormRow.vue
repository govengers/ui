<script setup lang="ts">
// FormRow: fields that belong together side by side, postal code and town. As wide as what goes into
// them, not one long ladder; below each other only where there is no room at all.
defineProps<{
  /** The columns in CSS: `7rem 1fr`. Without it they share the width equally. */
  split?: string | undefined
}>()
</script>

<template>
  <div class="ui-form-row"><div class="ui-form-row__fields" :style="{ '--ui-form-split': split }"><slot /></div></div>
</template>

<style scoped>
.ui-form-row { container-type: inline-size; min-width: 0; }
.ui-form-row__fields { display: grid; grid-template-columns: var(--ui-form-split, repeat(auto-fit, minmax(min(11rem, 100%), 1fr))); gap: var(--ui-space-4) var(--ui-space-3); align-items: start; }
.ui-form-row__fields > :slotted(*) { min-width: 0; }
/* Large type on a small screen: one below the other. */
@container (max-width: 14rem) { .ui-form-row__fields { grid-template-columns: minmax(0, 1fr); } }
</style>
