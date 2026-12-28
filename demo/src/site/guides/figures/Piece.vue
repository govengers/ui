<script setup lang="ts">
// The first example of a piece, alive, where a guide speaks of it.
import { defineAsyncComponent } from 'vue'
import { previews } from 'virtual:previews'
import { needLive } from '../../live'

const props = defineProps<{ path: string }>()
const view = defineAsyncComponent(async () => {
  await needLive()
  return (await previews[props.path]!()).default
})
</script>

<template>
  <div class="piece"><component :is="view" /></div>
</template>

<style scoped>
/* The title of the example says what the guide has just said. */
.piece :deep(> section > h2) { display: none; }
</style>
