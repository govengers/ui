<script setup lang="ts">
// NavName: the name of a group. A tooltip of its heading says all of it where it is cut, and what `more` there is to
// say; under a finger the name has two lines.
import { computed, ref } from 'vue'
import { useCut } from '../fit'
import Tooltip from '../Tooltip/Tooltip.vue'

const props = defineProps<{ text: string; more?: string | undefined }>()
const name = ref<HTMLElement | null>(null)
const cut = useCut(name, true)
const tip = computed(() => [cut.value ? props.text : '', props.more].filter(Boolean).join('. '))
</script>

<template>
  <span ref="name" class="ui-nav-name">{{ text }}</span>
  <Tooltip v-if="tip" :text="tip" kind="label" placement="end" />
</template>

<style scoped>
.ui-nav-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@media (pointer: coarse) { .ui-nav-name { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; white-space: normal; overflow-wrap: anywhere; } }
</style>
