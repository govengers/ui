<script setup lang="ts">
// The open part while it is on its way: its name, its days, what helps.
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
</script>

<template>
  <div class="part" aria-busy="true">
    <Skeleton width="16rem" height="1.75rem" shape="rect" />
    <Skeleton :lines="1" width="60%" />
    <Skeleton shape="rect" height="13rem" />
    <div class="rows"><Skeleton v-for="row in 4" :key="row" shape="rect" height="2.5rem" /></div>
  </div>
</template>

<style scoped>
.part { display: grid; align-content: start; gap: var(--ui-space-5); padding: var(--ui-space-5); background: var(--ui-surface); }
.rows { display: grid; gap: var(--ui-space-3); }
</style>
