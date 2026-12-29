<script setup lang="ts">
// The open part while it is on its way: its name, its days with whom they hit, and beside them what helps.
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
</script>

<template>
  <div class="coming" aria-busy="true">
    <Skeleton width="16rem" height="1.75rem" shape="rect" />
    <Skeleton :lines="1" width="60%" />
    <div class="both">
      <Skeleton shape="rect" height="20rem" />
      <div class="rows"><Skeleton v-for="row in 4" :key="row" :lines="3" /></div>
    </div>
  </div>
</template>

<style scoped>
.coming { display: grid; align-content: start; gap: var(--ui-space-5); }
.both, .rows { display: grid; align-content: start; gap: var(--ui-space-5); }
/* The same two columns as in PartDetail.vue. */
@container ui-pane (min-width: 38rem) { .both { grid-template-columns: minmax(0, 3fr) minmax(15.5rem, 2fr); gap: var(--ui-space-6); } }
@container ui-pane (min-width: 44rem) { .both { grid-template-columns: minmax(0, 3fr) minmax(19rem, 2fr); gap: var(--ui-space-8); } }
</style>
