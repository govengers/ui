<script setup lang="ts">
import { provideUndo } from '../../ui/undo'
import MosaicDashboard from './MosaicDashboard.vue'

// An application does this once, in its root component.
provideUndo()
</script>

<template>
  <section>
    <h2>The morning at a roastery</h2>
    <div class="frame"><MosaicDashboard /></div>
  </section>
  <section>
    <h2>The same morning, for people who know their customers by sight</h2>
    <div class="frame"><MosaicDashboard pictures /></div>
  </section>
  <section>
    <h2>The same morning at the packing bench, one order at a time</h2>
    <div class="frame"><MosaicDashboard arrange="next" /></div>
  </section>
</template>

<style scoped>
/* DemoPage spaces every demo <section>; a section inside the page must not get that margin. */
.frame :deep(section) { margin-bottom: 0; }
.frame { background: var(--ui-bg); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: hidden; }
</style>
