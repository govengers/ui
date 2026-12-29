<script setup lang="ts">
// MarkLayer: what lies over a page or its text: marks, the ring round the lit one, search hits, pins.
// It takes no press itself, except for the pins: the text under it can still be marked.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Tooltip from '../../Tooltip/Tooltip.vue'
import { tempoOf } from '../../tempo'
import { cornerOf, type Box, type PageMark, type PlacedMark } from './pages'

const props = defineProps<{
  marks: readonly PlacedMark[]
  pins: readonly { mark: PageMark; sign: string }[]
  hits: readonly { box: Box; now: boolean }[]
  lit?: string | undefined
  /** Somebody looks for words: only what was found stands out, and the ring round the lit mark. */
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
  const tempo = ring.value && now && before && tempoOf(ring.value, '--ui-duration', '--ui-ease-out')
  if (tempo) ring.value!.animate([at(before), at(now)], tempo)
}, { flush: 'post' })
</script>

<template>
  <div class="ui-marks">
    <template v-for="({ mark, box }, index) in marks" :key="`${mark.id}:${index}`">
      <span class="ui-marks__mark" :data-mark-box="mark.id" :data-quiet="mark.quiet || searched || undefined" :data-lit="(mark.id === lit && !searched) || undefined" :style="at(box)" />
    </template>
    <span v-for="({ box, now }, index) in hits" :key="index" class="ui-marks__hit" :data-now="now || undefined" :style="at(box)" />
    <span v-if="litBox" ref="ring" class="ui-marks__ring" :style="at(litBox)" />
    <button
      v-for="{ mark, sign } in pins" :key="mark.id" type="button" class="ui-marks__pin" :data-mark-box="mark.id" :data-lit="mark.id === lit || undefined" :data-done="mark.done || undefined" :data-corner="cornerOf(mark.at!)"
      :aria-label="t('ui.pageNote', { n: sign, label: mark.label })" :style="{ left: percent(mark.at!.x), top: percent(mark.at!.y) }"
      @pointerenter="emit('light', mark.id)" @pointerleave="emit('light', undefined)" @focus="emit('light', mark.id)" @blur="emit('light', undefined)" @click.stop="emit('press', mark.id)"
    ><span>{{ sign }}</span><Tooltip :text="mark.label" kind="label" press="show" /></button>
  </div>
</template>

<style scoped>
.ui-marks { position: absolute; inset: 0; pointer-events: none; }
.ui-marks > * { position: absolute; }
/* A highlighter: what is printed stays as dark as it is. */
.ui-marks__mark, .ui-marks__hit { background: var(--ui-paper-mark); border-radius: 2px; box-shadow: 0 0 0 calc(2px * var(--_scale, 1)) var(--ui-paper-mark); mix-blend-mode: multiply; }
/* With the words it lies on, not before them (ui-pages-in). */
.ui-marks__mark { transition: opacity var(--ui-duration-fast) var(--ui-ease-out); animation: ui-marks-in var(--ui-duration) var(--ui-ease-out); }
.ui-marks__mark[data-quiet]:not([data-lit]) { opacity: 0; }
/* On a page made smaller it comes closer, or it would lie over the lines above and below. */
.ui-marks__ring { --_line: max(1px, round(2px * var(--_scale, 1), 1px)); --_gap: calc(.1875rem * var(--_scale, 1)); box-sizing: content-box; padding: var(--_gap); translate: calc(-1 * (var(--_gap) + var(--_line))) calc(-1 * (var(--_gap) + var(--_line))); border: var(--_line) solid var(--ui-accent); border-radius: .25rem; animation: ui-marks-in var(--ui-duration-fast) var(--ui-ease-out); }
.ui-marks__hit[data-now] { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
@keyframes ui-marks-in { from { opacity: 0; } }

/* A pin stands on its point with one corner: the words it is about stay free. */
.ui-marks__pin { appearance: none; display: grid; padding: 0; border: 0; background: none; font: inherit; align-items: end; justify-items: left; inline-size: 1.75rem; block-size: 1.75rem; translate: 0 -100%; pointer-events: auto; cursor: pointer; animation: ui-marks-pin var(--ui-duration) var(--ui-ease-spring) backwards; }
.ui-marks__pin > span:first-child { display: grid; place-items: center; min-inline-size: 1.5rem; block-size: 1.5rem; padding-inline: var(--ui-space-1); border: 2px solid var(--ui-paper); border-radius: 0.875rem 0.875rem 0.875rem 0.125rem; background: var(--ui-accent); color: var(--ui-on-accent); box-shadow: var(--ui-shadow-sm); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-semibold); font-variant-numeric: tabular-nums; }
.ui-marks__pin[data-corner$="right"] { justify-items: right; translate: -100% -100%; }
.ui-marks__pin[data-corner^="top"] { align-items: start; translate: 0 0; }
.ui-marks__pin[data-corner="top-right"] { translate: -100% 0; }
.ui-marks__pin[data-corner="bottom-right"] > span:first-child { border-radius: 0.875rem 0.875rem 0.125rem; }
.ui-marks__pin[data-corner="top-left"] > span:first-child { border-radius: 0.125rem 0.875rem 0.875rem; }
.ui-marks__pin[data-corner="top-right"] > span:first-child { border-radius: 0.875rem 0.125rem 0.875rem 0.875rem; }
.ui-marks__pin[data-done] > span:first-child { background: var(--ui-paper); color: var(--ui-on-paper); border-color: var(--ui-paper-line); box-shadow: none; }
.ui-marks__pin[data-lit] > span:first-child { outline: 2px solid var(--ui-accent); outline-offset: 1px; }
.ui-marks__pin:focus-visible { outline: none; }
.ui-marks__pin:focus-visible > span:first-child { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
@media (pointer: coarse) { .ui-marks__pin { inline-size: var(--ui-touch-min); block-size: var(--ui-touch-min); } }
@keyframes ui-marks-pin { from { opacity: 0; scale: calc(1 - var(--ui-motion) * .5); } }
</style>
