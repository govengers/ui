<script setup lang="ts">
// Every section of a demo on one page and nothing around them: what the scripts take pictures of
// (`just look ui/Button`), and what somebody who works on a piece has open.
import { computed, defineAsyncComponent } from 'vue'
import { demos } from '../../demos'
import LedTo from './LedTo.vue'

const props = defineProps<{ piece: string; /** Where a link of it leads. */ led?: string | undefined }>()
const demo = computed(() => demos.find(item => `${item.group}/${item.name}` === props.piece))
const view = computed(() => (demo.value ? defineAsyncComponent(demo.value.load) : null))
</script>

<template>
  <main>
    <article v-if="demo" class="demo" :data-demo="demo.name">
      <h1>{{ demo.name }}</h1>
      <component :is="view" />
    </article>
    <p v-else>No demo named {{ piece }}.</p>
    <LedTo alone :to="led" />
  </main>
</template>

<style scoped>
main { min-width: 0; max-width: var(--ui-page-max); padding: var(--ui-page-p); overflow-x: clip; }
h1 { margin-bottom: var(--ui-space-6); font-size: var(--ui-text-xl); }
.demo > :deep(section) { margin-bottom: var(--ui-space-8); }
.demo > :deep(section > h2) { margin-bottom: var(--ui-space-3); font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
</style>
