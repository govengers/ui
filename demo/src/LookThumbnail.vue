<script setup lang="ts">
// A live thumbnail: the look's application in a frame of desktop width, scaled to the card. The
// frame is a picture here (inert); the link over it opens the application.
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import type { Look } from './looks'

defineProps<{ look: Look; path: string }>()
const width = 1280
const height = 800
const box = useTemplateRef<HTMLElement>('box')
const scale = ref(0.4)
const observer = new ResizeObserver(([entry]) => { if (entry) scale.value = entry.contentRect.width / width })
onMounted(() => { if (box.value) observer.observe(box.value) })
onBeforeUnmount(() => observer.disconnect())
const base = import.meta.env.BASE_URL
</script>

<template>
  <a ref="box" class="thumb" :href="`${base}app/starter/?look=${look.preset}`" :aria-label="`Open the ${look.preset} application`">
    <iframe :src="`${base}app/starter${path}?look=${look.preset}&bare=1`" :width="width" :height="height" :style="{ transform: `scale(${scale})` }" loading="lazy" tabindex="-1" aria-hidden="true" title="" inert />
  </a>
</template>

<style scoped>
.thumb { display: block; aspect-ratio: 8 / 5; overflow: hidden; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface-2); }
iframe { display: block; border: 0; transform-origin: 0 0; pointer-events: none; }
@media (hover: hover) { .thumb:hover { border-color: var(--ui-accent); } }
</style>
