<script setup lang="ts">
// FileSheet: the type of a file that has no picture, on a small sheet of paper: "PDF". White in every
// theme and in forced colours, as wide as it is told. The name beside it says the same, so it is not read out.
import { computed } from 'vue'
import Icon from '../Icon/Icon.vue'
import { extensionOf, kindIcon, kindOf } from './file'

const props = defineProps<{ name: string; type?: string | undefined }>()
const extension = computed(() => extensionOf(props.name).toUpperCase())
</script>

<template>
  <span class="ui-file-sheet" aria-hidden="true"><template v-if="extension">{{ extension }}</template><Icon v-else :name="kindIcon[kindOf(name, type)]" /></span>
</template>

<style scoped>
.ui-file-sheet { forced-color-adjust: none; display: grid; place-items: center; inline-size: 3.5rem; aspect-ratio: 210 / 297; background: var(--ui-paper); box-shadow: 0 0 0 1px var(--ui-paper-line); color: var(--ui-on-paper); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-semibold); }
</style>
