<script setup lang="ts">
import FigureDashboard from './FigureDashboard.vue'
</script>

<template>
  <section>
    <h2>The page, framed</h2>
    <div class="frame"><FigureDashboard /></div>
  </section>
</template>

<style scoped>
/* DemoPage spaces every demo <section>; a section inside the page must not get that margin. */
.frame :deep(section) { margin-bottom: 0; }
.frame { background: var(--ui-bg); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: hidden; }
</style>
