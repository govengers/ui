<script setup lang="ts">
// The page of an order while it is on its way: the answer, the steps under it, the lines.
import Card from '../../../../../ui/Card/Card.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
</script>

<template>
  <div class="order-columns" data-panes aria-busy="true">
    <div class="order-column">
      <Card><Skeleton width="min(100%, 24rem)" height="1.75rem" /><Skeleton shape="row" lead="none" :lines="1" :count="7" /></Card>
      <Card><Skeleton shape="row" lead="none" :lines="1" :count="3" /></Card>
    </div>
    <div class="order-column"><Card><Skeleton :lines="4" /></Card><Card><Skeleton :lines="5" /></Card></div>
  </div>
</template>

<style src="./order.css"></style>
