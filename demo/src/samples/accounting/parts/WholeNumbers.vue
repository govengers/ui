<script setup lang="ts">
// A text whose document numbers never break: RE-2026-0176 goes to the next line as one.
import { computed } from 'vue'

const props = defineProps<{ text: string }>()
/** Every second part is a number with a hyphen in it. */
const parts = computed(() => props.text.split(/([^\s,]*-\d[^\s,]*)/))
</script>

<template>
  <span><template v-for="(part, index) in parts" :key="index"><span v-if="index % 2 === 1" class="number">{{ part }}</span><template v-else>{{ part }}</template></template></span>
</template>

<style scoped>
.number { white-space: nowrap; }
</style>
