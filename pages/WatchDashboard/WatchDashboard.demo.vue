<script setup lang="ts">
import WatchDashboard from './WatchDashboard.vue'
</script>

<template>
  <section>
    <h2>A morning at a coffee roaster</h2>
    <div class="frame"><WatchDashboard /></div>
  </section>
  <section>
    <h2>In two panes, with every reason written out</h2>
    <div class="frame"><WatchDashboard arrange="panes" /></div>
  </section>
</template>

<style scoped>
/* DemoPage spaces every demo <section>; a section inside the page must not get that margin. */
.frame :deep(section) { margin-bottom: 0; }
.frame { background: var(--ui-bg); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: clip; }
</style>
