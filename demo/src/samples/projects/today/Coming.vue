<script setup lang="ts">
// The shape of Today while its first answer is on the way: rows with a face, and an entry with who asks.
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'

defineProps<{ part: 'list' | 'entry' }>()
</script>

<template>
  <div class="coming" :data-part="part" aria-busy="true">
    <template v-if="part === 'list'">
      <div v-for="row in 4" :key="row" class="row"><Skeleton shape="circle" width="1.75rem" /><Skeleton :lines="2" /></div>
    </template>
    <template v-else>
      <Skeleton width="60%" height="1.5rem" />
      <Skeleton width="40%" />
      <Skeleton shape="rect" height="7rem" />
      <Skeleton :lines="4" />
    </template>
  </div>
</template>

<style scoped>
.coming { display: grid; align-content: start; }
[data-part="list"] { gap: var(--ui-space-6); padding: var(--ui-space-3); }
[data-part="entry"] { gap: var(--ui-space-5); padding: var(--ui-pane-p); }
.row { display: grid; grid-template-columns: 1.75rem minmax(0, 1fr); gap: var(--ui-space-3); }
</style>
