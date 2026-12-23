<script setup lang="ts">
import Card from '../Card/Card.vue'
import Sparkline from './Sparkline.vue'

const visits = [31, 28, 35, 42, 40, 38, 47, 52, 49, 55, 61, 58]
const gaps = [12, 14, 13, null, null, 18, null, 16, 19, 21]
</script>

<template>
  <section>
    <h2>Beside a figure, with a gap, from 0</h2>
    <div class="grid">
      <Card><p>Visits, 58 today</p><Sparkline :values="visits" label="Visits per day over 12 days, 58 today" /></Card>
      <Card><p>Days without data</p><Sparkline :values="gaps" label="Orders per day over 10 days, 3 of them missing, 21 today" :tone="3" /></Card>
      <Card><p>The same visits from 0</p><Sparkline :values="visits" zero label="Visits per day over 12 days on a scale from 0, 58 today" /></Card>
    </div>
  </section>
  <section>
    <h2>Status tones; equal values, one value</h2>
    <div class="grid">
      <Card><p>Failed runs</p><Sparkline :values="[1, 0, 2, 1, 4, 3, 6]" label="Failed runs per day over a week, 6 today" tone="danger" /></Card>
      <Card><p>Always the same</p><Sparkline :values="[4, 4, 4, 4]" label="Four orders on each of the last 4 days" /></Card>
      <Card><p>The first day</p><Sparkline :values="[7]" label="7 orders on the first day" /></Card>
    </div>
  </section>
</template>

<style scoped>
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr)); gap: var(--ui-space-4); }
p { margin-bottom: var(--ui-space-3); font-size: var(--ui-text-sm); color: var(--ui-muted); }
</style>
