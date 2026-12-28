<script setup lang="ts">
// The list before the bank's lines are there: rows of the same measure, so nothing moves when they come.
import Skeleton from '../../../../../../ui/Skeleton/Skeleton.vue'

const widths = ['18ch', '13ch', '16ch', '11ch', '15ch', '19ch', '14ch', '17ch']
</script>

<template>
  <ul class="rows" aria-busy="true">
    <li v-for="(width, index) in widths" :key="index">
      <Skeleton width="4ch" />
      <span class="who"><Skeleton :width="width" /><Skeleton :width="widths.at(-1 - index)!" /></span>
      <Skeleton width="7ch" />
    </li>
  </ul>
</template>

<style scoped>
.rows { list-style: none; margin: var(--ui-space-6) 0 0; padding: 0; border-block-start: var(--ui-table-edge, var(--ui-border-width)) solid var(--ui-ink); }
li { display: grid; grid-template-columns: 3.5rem minmax(0, 1fr) auto; align-items: center; column-gap: var(--ui-space-4); padding: calc(var(--ui-space-1) * 1.5) var(--ui-space-3); border-block-end: var(--ui-border-width) solid var(--ui-table-rule); }
.who { display: grid; margin-block: calc(-1 * var(--ui-space-1)); }
</style>
