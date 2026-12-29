<script setup lang="ts">
// Several numbers one after the other, each a link: A-03-2, A-03-3.
import RecordLink from './RecordLink.vue'

defineProps<{ ids: readonly string[] }>()
</script>

<template>
  <template v-for="(id, index) in ids" :key="id"><template v-if="index > 0">, </template><RecordLink :id="id" /></template>
</template>
