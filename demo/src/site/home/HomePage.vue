<script setup lang="ts">
// The start page of the site: what it is in one line, a running application to press, then the ways
// in: a piece by what it is for, a look, a text for the agent.
import FindByNeed from './FindByNeed.vue'
import HandOver from './HandOver.vue'
import HomeHead from './HomeHead.vue'
</script>

<template>
  <div class="home" data-page="home">
    <HomeHead />
    <FindByNeed />
    <HandOver />
  </div>
</template>

<style scoped>
.home { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-16); }
</style>
