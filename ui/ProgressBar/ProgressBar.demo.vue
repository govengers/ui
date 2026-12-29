<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import ProgressBar from './ProgressBar.vue'

// An index of 48,200 papers is written anew: the first minute nobody knows how many there are.
const done = ref(0.31)
let timer: ReturnType<typeof setInterval>
onMounted(() => { timer = setInterval(() => { done.value = done.value >= 0.94 ? 0.31 : done.value + 0.03 }, 900) })
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <section>
    <h2>Writing the search index</h2>
    <div class="one">
      <p><span>{{ Math.round(done * 48_200).toLocaleString('en') }} of 48,200 papers</span><span>{{ Math.floor(done * 100) }}%</span></p>
      <ProgressBar label="Writing the search index" :value="done" size="md" />
    </div>
  </section>
  <section>
    <h2>It runs, how far is not known</h2>
    <div class="one"><p><span>Counting the papers</span></p><ProgressBar label="Counting the papers" size="md" /></div>
  </section>
  <section>
    <h2>It waits, and it stopped</h2>
    <div class="one"><p><span>Waiting for the backup to end</span></p><ProgressBar label="Waiting" still /></div>
    <div class="one"><p><span>Stopped by Aylin Demir at 14,942 papers</span></p><ProgressBar label="Stopped" still :value="0.31" /></div>
  </section>
</template>

<style scoped>
.one { display: grid; gap: var(--ui-space-2); max-width: 26rem; margin-block-end: var(--ui-space-5); font-size: var(--ui-text-sm); }
p { display: flex; justify-content: space-between; font-variant-numeric: tabular-nums lining-nums; }
</style>
