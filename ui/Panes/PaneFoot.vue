<script setup lang="ts">
// The foot of a pane: what one does with what stands above it. It stays while the pane scrolls.
</script>

<template>
  <footer class="ui-pane-foot"><slot /></footer>
</template>

<style>
/* A toast stands above what is done here, not on it. */
:root:has(.ui-pane:is([data-place="beside"], [data-place="over"], [data-place="here"]) .ui-pane-foot) { --ui-toast-lift: calc(var(--ui-control-h) + 2 * var(--ui-space-3)); }
</style>

<style scoped>
.ui-pane-foot {
  position: sticky;
  inset-block-end: 0;
  /* Over the head of a Table that stays in this pane, too. */
  z-index: calc(var(--ui-z-sticky) + 2);
  flex: none;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-2);
  margin: auto calc(-1 * var(--_pane-p)) calc(-1 * var(--_pane-p));
  padding: var(--ui-space-3) var(--ui-page-p);
  padding-block-end: max(var(--ui-space-3), env(safe-area-inset-bottom, 0px));
  border-block-start: var(--ui-border-width) solid var(--ui-divider);
  background: var(--_pane-ground);
}
/* Large text on a phone: it would lie over half of what it is about. */
@container ui-pane (width < 14rem) { .ui-pane-foot { position: static; } }
@media print { .ui-pane-foot { display: none; } }
</style>
