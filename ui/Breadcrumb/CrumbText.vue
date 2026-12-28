<script setup lang="ts">
// CrumbText: the name of a level in one line, and the whole of it in a tooltip when it is cut.
import { ref } from 'vue'
import { useCut } from '../fit'
import Tooltip from '../Tooltip/Tooltip.vue'

defineProps<{ text: string }>()
const name = ref<HTMLElement | null>(null)
const cut = useCut(name)
</script>

<template>
  <span ref="name" class="ui-breadcrumb__text">{{ text }}</span>
  <Tooltip v-if="cut" :text="text" kind="label" />
</template>

<style scoped>
.ui-breadcrumb__text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
