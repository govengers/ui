<script setup lang="ts">
// A sentence that names records: each number in it leads to its record and is never broken at its dash.
import { computed } from 'vue'
import RecordLink from './RecordLink.vue'
import { recordNumber } from './records'

const props = defineProps<{ text: string }>()
/** Every second part is a number. */
const parts = computed(() => props.text.split(new RegExp(recordNumber, 'g')))
</script>

<template>
  <template v-for="(part, index) in parts" :key="index"><RecordLink v-if="index % 2 === 1" :id="part" /><template v-else>{{ part }}</template></template>
</template>
