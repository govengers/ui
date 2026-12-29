<script setup lang="ts">
// A sentence with the numbers of issues in it: "FW-214" is not torn apart at its hyphen, and with `leads`
// it is the way there.
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { to } from '../areas'

const props = defineProps<{ text: string; leads?: boolean | undefined }>()
/** Every other part is a number. */
const parts = computed(() => props.text.split(/(\b[A-Z]{2,4}-\d+\b)/))
</script>

<template>
  <template v-for="(part, at) in parts" :key="at">
    <RouterLink v-if="at % 2 === 1 && leads" class="id" :to="to('issue', { params: { id: part } })!">{{ part }}</RouterLink>
    <span v-else-if="at % 2 === 1" class="id">{{ part }}</span>
    <template v-else>{{ part }}</template>
  </template>
</template>

<style scoped>
.id { white-space: nowrap; }
a { color: inherit; }
</style>
