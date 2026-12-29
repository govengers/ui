<script setup lang="ts">
import { releases } from '@/fake/changelog'
import Changelog from './Changelog.vue'
</script>

<template>
  <section id="changelog">
    <h2>After an update from 2.3 to 2.4.1</h2>
    <div class="frame"><Changelog :releases="releases" version="2.4.1" seen="2.3" /></div>
  </section>
  <section>
    <h2>Before the first notes</h2>
    <div class="frame"><Changelog :releases="[]" version="1.0.0" /></div>
  </section>
</template>

<style scoped>
/* DemoPage spaces every demo <section>; the ones inside the page keep their own room. */
.frame :deep(section) { margin-bottom: 0; }
.frame { background: var(--ui-bg); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: clip; }
</style>
