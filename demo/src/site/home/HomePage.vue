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
.first { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-5); }
</style>
