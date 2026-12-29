<script setup lang="ts">
// CrumbText: the name of a level in one line, and the whole of it in a tooltip when it is cut. The page
// itself is no link: there a press has nothing else to do, and shows it, by a finger too.
import { ref, watch } from 'vue'
import { useCut } from '../fit'
import Tooltip from '../Tooltip/Tooltip.vue'

defineProps<{ text: string; press?: 'hide' | 'show' | undefined }>()
const emit = defineEmits<{ cut: [cut: boolean] }>()
const name = ref<HTMLElement | null>(null)
const cut = useCut(name)
watch(cut, (now) => emit('cut', now))
</script>

<template>
  <span ref="name" class="ui-breadcrumb__text" dir="auto">{{ text }}</span>
  <Tooltip v-if="cut" :text="text" kind="label" :press="press" />
</template>

<style scoped>
.ui-breadcrumb__text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
