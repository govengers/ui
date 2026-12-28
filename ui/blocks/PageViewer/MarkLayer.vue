<script setup lang="ts">
// MarkLayer: what lies over a page or its text: marks, the ring round the lit one, search hits, pins.
// It takes no press itself, except for the pins: the text under it can still be marked.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Box, PageMark, PlacedMark } from './pages'

const props = defineProps<{
  marks: readonly PlacedMark[]
  pins: readonly { mark: PageMark; sign: string }[]
  hits: readonly { box: Box; now: boolean }[]
  lit?: string | undefined
  /** Somebody looks for words: only what was found stands out, and the lit mark. */
  searched?: boolean | undefined
}>()
const emit = defineEmits<{ light: [id: string | undefined]; press: [id: string] }>()

const { t } = useI18n()
const percent = (share: number): string => `${share * 100}%`
const at = (box: Box): Record<string, string> => ({ left: percent(box.x), top: percent(box.y), width: percent(box.width), height: percent(box.height) })

/** The ring goes from place to place when both are on this page, so the eye goes with it. */
const ring = ref<HTMLElement | null>(null)
const litBox = computed(() => props.marks.find(({ mark }) => mark.id === props.lit)?.box)
watch(litBox, (now, before) => {
  const element = ring.value
  if (!now || !before || !element?.animate) return
  const style = getComputedStyle(element)
  if (Number(style.getPropertyValue('--ui-motion')) === 0) return
  const time = style.getPropertyValue('--ui-duration').trim()
  element.animate([at(before), at(now)], { duration: parseFloat(time) * (time.endsWith('ms') ? 1 : 1000) || 0, easing: style.getPropertyValue('--ui-ease-out').trim() || 'ease-out' })
}, { flush: 'post' })
</script>

<template>
  <div class="ui-marks">
    <template v-for="({ mark, box }, index) in marks" :key="`${mark.id}:${index}`">
      <span class="ui-marks__mark" :data-mark-box="mark.id" :data-quiet="mark.quiet || searched || undefined" :data-lit="mark.id === lit || undefined" :style="at(box)" />
    </template>
    <span v-for="({ box, now }, index) in hits" :key="index" class="ui-marks__hit" :data-now="now || undefined" :style="at(box)" />
    <span v-if="litBox" ref="ring" class="ui-marks__ring" :style="at(litBox)" />
    <button
      v-for="{ mark, sign } in pins" :key="mark.id" type="button" class="ui-marks__pin" :data-mark-box="mark.id" :data-lit="mark.id === lit || undefined" :data-done="mark.done || undefined"
      :aria-label="t('ui.pageNote', { n: sign, label: mark.label })" :style="{ left: percent(mark.at!.x), top: percent(mark.at!.y) }"
      @pointerenter="emit('light', mark.id)" @pointerleave="emit('light', undefined)" @focus="emit('light', mark.id)" @blur="emit('light', undefined)" @click.stop="emit('press', mark.id)"
    ><span>{{ sign }}</span></button>
  </div>
</template>

<style scoped>
.ui-marks { position: absolute; inset: 0; pointer-events: none; }
.ui-marks > * { position: absolute; }
/* A highlighter: what is printed stays as dark as it is. */
.ui-marks__mark, .ui-marks__hit { background: var(--ui-paper-mark); border-radius: 2px; box-shadow: 0 0 0 2px var(--ui-paper-mark); mix-blend-mode: multiply; }
.ui-marks__mark { transition: opacity var(--ui-duration-fast) var(--ui-ease-out); }
.ui-marks__mark[data-quiet]:not([data-lit]) { opacity: 0; }
.ui-marks__ring { box-sizing: content-box; padding: .1875rem; translate: -.3125rem -.3125rem; border: 2px solid var(--ui-accent); border-radius: .25rem; animation: ui-marks-in var(--ui-duration-fast) var(--ui-ease-out); }
.ui-marks__hit[data-now] { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
@keyframes ui-marks-in { from { opacity: 0; } }

.ui-marks__pin { appearance: none; display: grid; padding: 0; border: 0; background: none; font: inherit; place-items: center; inline-size: 1.75rem; block-size: 1.75rem; translate: -50% -50%; pointer-events: auto; cursor: pointer; animation: ui-marks-pin var(--ui-duration) var(--ui-ease-spring) backwards; }
.ui-marks__pin > span { display: grid; place-items: center; min-inline-size: 1.5rem; block-size: 1.5rem; padding-inline: var(--ui-space-1); border: 2px solid var(--ui-paper); border-radius: var(--ui-radius-pill); background: var(--ui-accent); color: var(--ui-on-accent); box-shadow: var(--ui-shadow-sm); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-semibold); font-variant-numeric: tabular-nums; }
.ui-marks__pin[data-done] > span { background: var(--ui-paper); color: var(--ui-on-paper); border-color: var(--ui-paper-line); box-shadow: none; }
.ui-marks__pin[data-lit] > span { outline: 2px solid var(--ui-accent); outline-offset: 1px; }
.ui-marks__pin:focus-visible { outline: none; }
.ui-marks__pin:focus-visible > span { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
@media (pointer: coarse) { .ui-marks__pin { inline-size: var(--ui-touch-min); block-size: var(--ui-touch-min); } }
@keyframes ui-marks-pin { from { opacity: 0; scale: calc(1 - var(--ui-motion) * .5); } }
</style>
