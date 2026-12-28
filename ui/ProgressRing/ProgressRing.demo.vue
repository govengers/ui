<script setup lang="ts">
import ProgressRing from './ProgressRing.vue'
</script>

<template>
  <section>
    <h2>0, 7, 72 and 100 %</h2>
    <div class="row"><ProgressRing v-for="value in [0, 0.07, 0.72, 1]" :key="value" :value="value" label="Active customers" /></div>
  </section>
</template>

<style scoped>
.row { display: grid; grid-template-columns: repeat(auto-fill, 9rem); gap: var(--ui-space-5); }
</style>
