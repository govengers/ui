<script setup lang="ts">
import BrandPanel from '../BrandPanel/BrandPanel.vue'
import Card from '../Card/Card.vue'
import TrendChart from './TrendChart.vue'

const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const values = [31, 28, 36, 41, 39, 47, 44, 30, 52, 58, 55, 63]
const points = names.map((label, index) => ({ label, value: values[index]! }))
const orders = (value: number) => `${value} orders`
</script>

<template>
  <section>
    <h2>Line (hover, or focus and use the arrow keys)</h2>
    <Card><TrendChart label="Orders per month" :points="points" :format="orders" /></Card>
  </section>
  <section>
    <h2>Bars</h2>
    <Card><TrendChart variant="bars" label="Orders per month" :points="points" :format="orders" /></Card>
  </section>
  <section>
    <h2>On the chrome ground, and bare</h2>
    <div class="row">
      <div class="box"><BrandPanel><TrendChart variant="bars" tone="chrome" label="Orders per month" :points="points" :format="orders" /></BrandPanel></div>
      <Card title="Orders"><TrendChart bare label="Orders per month" :points="points" :format="orders" /></Card>
    </div>
  </section>
</template>

<style scoped>
.row { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr)); gap: var(--ui-space-4); align-items: start; }
.box { border-radius: var(--ui-radius-card); overflow: hidden; }
</style>
