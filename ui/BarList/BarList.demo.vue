<script setup lang="ts">
import Card from '../Card/Card.vue'
import BarList from './BarList.vue'

const items = [{ label: 'Germany', value: 48 }, { label: 'Austria', value: 27 }, { label: 'Switzerland', value: 21 }, { label: 'A country with a long name that ends in an ellipsis', value: 9 }, { label: 'France', value: 0 }]
const linked = items.slice(0, 3).map(item => ({ ...item, to: { path: '/pages/ListPage' } }))
</script>

<template>
  <section>
    <h2>Plain and linked</h2>
    <div class="row">
      <Card title="Customers by country"><BarList label="Customers by country" :items="items" /></Card>
      <Card title="Linked rows"><BarList label="Customers by country, linked" :items="linked" :format="value => `${value} customers`" /></Card>
    </div>
  </section>
</template>

<style scoped>
.row { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr)); gap: var(--ui-space-4); align-items: start; }
</style>
