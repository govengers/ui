<script setup lang="ts">
// The start page of the site: what it is in one line, a running application to press, then the ways
// in: a piece by what it is for, a look, a text for the agent.
import FindByNeed from './FindByNeed.vue'
import FourLooks from './FourLooks.vue'
import HandOver from './HandOver.vue'
import HomeHead from './HomeHead.vue'
import Stage from './Stage.vue'
</script>

<template>
  <div class="home" data-page="home">
    <div class="first">
      <HomeHead />
      <Stage />
    </div>
    <FindByNeed />
    <FourLooks />
    <HandOver />
  </div>
</template>

<style scoped>
.home { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-16); }
/* Head and application are one screen: the application takes what the head leaves, and never less than its work needs. */
.first { display: grid; grid-template: auto minmax(0, 1fr) auto / minmax(0, 1fr); gap: var(--ui-space-4); }
@media (min-width: 64.01rem) { .first { min-height: min(66rem, calc(100dvh - var(--ui-topbar-h) - var(--ui-space-6))); margin-block-start: calc(var(--ui-space-4) - var(--ui-space-8)); gap: var(--ui-space-3); } }
</style>
