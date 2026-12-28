<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from './Button/Button.vue'
import Icon from './Icon/Icon.vue'
import { formatPercent } from './format'
import { useZoom, type Scale } from './zoom'
import bench from '@/pictures/sash-on-bench.webp'

const { t, locale } = useI18n()

// A photograph, looked at closely: it is seen whole until somebody wants more of it.
const box = ref<HTMLElement | null>(null)
const chosen = ref<Scale>('auto')
const zoom = useZoom(box, { chosen, size: () => ({ width: 1200, height: 800 }), auto: 'whole', pull: () => true })
</script>

<template>
  <div class="demo">
    <section>
      <h2>A picture that is looked at closely</h2>
      <div class="frame">
        <div class="tools">
          <Button size="sm" variant="ghost" :label="t('ui.zoomOut')" :disabled="!zoom.smaller.value" @click="zoom.smaller.value && zoom.to(zoom.smaller.value)"><template #icon><Icon name="minus" /></template></Button>
          <output>{{ formatPercent(zoom.scale.value, locale) }}</output>
          <Button size="sm" variant="ghost" :label="t('ui.zoomIn')" :disabled="!zoom.larger.value" @click="zoom.larger.value && zoom.to(zoom.larger.value)"><template #icon><Icon name="plus" /></template></Button>
          <Button size="sm" variant="ghost" :disabled="chosen === 'auto'" @click="zoom.to('auto')">Whole picture</Button>
        </div>
        <div ref="box" class="box" tabindex="0" role="region" aria-label="Sash on the bench" v-on="zoom.on" @dblclick="zoom.closer({ x: $event.clientX, y: $event.clientY })">
          <img data-zoomed :src="bench" alt="A window sash on a workbench, its lower rail taken out" draggable="false" :style="{ inlineSize: `${zoom.width.value}px`, blockSize: `${zoom.height.value}px` }">
        </div>
      </div>
      <p class="note">Ctrl or Cmd and the wheel, a pinch, two taps or a double click. A mouse pulls the picture along.</p>
    </section>
  </div>
</template>

<style scoped>
.demo { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-12); }
h2 { margin-block-end: var(--ui-space-4); font-size: var(--ui-text-md); }
.frame { max-inline-size: 48rem; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: clip; background: var(--ui-surface); }
.tools { display: flex; align-items: center; gap: var(--ui-space-1); padding: var(--ui-space-2) var(--ui-space-3); border-block-end: 1px solid var(--ui-border); }
output { min-inline-size: 3.5rem; font-size: var(--ui-text-sm); font-variant-numeric: tabular-nums; text-align: center; }
.box { block-size: 26rem; display: grid; align-items: safe center; justify-items: safe center; overflow: auto; overscroll-behavior: contain; touch-action: pan-x pan-y; background: var(--ui-sunk); }
.box:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: -2px; }
.box[data-pulling] { cursor: grabbing; }
img { display: block; max-inline-size: none; user-select: none; }
.note { margin-block-start: var(--ui-space-3); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
</style>
