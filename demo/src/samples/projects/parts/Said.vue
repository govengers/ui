<script setup lang="ts">
// A sentence with the numbers of issues in it: "FW-214" is not torn apart at its hyphen.
import { computed } from 'vue'

const props = defineProps<{ text: string }>()
/** Every other part is a number. */
const parts = computed(() => props.text.split(/(\b[A-Z]{2,4}-\d+\b)/))
</script>

<template>
  <template v-for="(part, at) in parts" :key="at"><span v-if="at % 2 === 1" class="id">{{ part }}</span><template v-else>{{ part }}</template></template>
</template>

<style scoped>
.id { white-space: nowrap; }
</style>
