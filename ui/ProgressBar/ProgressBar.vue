<script setup lang="ts">
// ProgressBar: how far something that runs has come, as a thin line. Without a value a part of it
// travels: it runs, and nobody knows how long. It never draws a share it was not told.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatPercent } from '../format'

const props = withDefaults(defineProps<{
  /** What runs, for a screen reader: "Uploading plan.pdf". */
  label: string
  /** 0 to 1. Undefined: it runs, how far is not known. */
  value?: number | undefined
  /** `still`: it does not run now, it waits or it stopped. The bar keeps what it had. */
  still?: boolean | undefined
  size?: 'sm' | 'md' | undefined
}>(), { size: 'sm' })

const { locale } = useI18n()
const share = computed(() => (props.value === undefined || Number.isNaN(props.value) ? undefined : Math.min(1, Math.max(0, props.value))))
/** Whole percent, so that a bar fed with every packet does not speak and draw a hundred times. Rounded down: 100% is the end. */
const percent = computed(() => (share.value === undefined ? undefined : Math.floor(share.value * 100)))
</script>

<template>
  <span class="ui-progress-bar" :data-size="size" :data-state="still ? 'still' : share === undefined ? 'unknown' : undefined">
    <progress class="ui-visually-hidden" max="100" :value="percent" :aria-label="label" :aria-valuetext="percent === undefined ? undefined : formatPercent(percent / 100, locale)" />
    <span v-if="!still || share !== undefined" class="ui-progress-bar__fill" aria-hidden="true" :style="share === undefined ? undefined : { '--_share': share }" />
  </span>
</template>

<style scoped>
.ui-progress-bar {
  position: relative;
  display: block;
  overflow: clip;
  height: var(--ui-space-1);
  border-radius: var(--ui-radius-pill);
  background: var(--ui-track);
}
.ui-progress-bar[data-size="md"] { height: var(--ui-space-2); }
/* As wide as the track and moved in from the start: only a transform changes, and its end stays round. */
.ui-progress-bar__fill {
  --_way: 1;
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: var(--ui-progress, var(--ui-info));
  translate: calc(var(--_way) * (var(--_share, 1) - 1) * 100%) 0;
  transition: translate var(--ui-duration-move) linear, background-color var(--ui-duration) var(--ui-ease);
}
[dir="rtl"] .ui-progress-bar__fill { --_way: -1; }
.ui-progress-bar[data-state="still"] > .ui-progress-bar__fill { background: var(--ui-border-strong); }

/* A quarter of the track that travels: nobody takes it for a share. It rests in the middle, pale: so it stands
   where nothing may travel and where a page has its animations off, and the words beside it say that it runs. */
.ui-progress-bar[data-state="unknown"] > .ui-progress-bar__fill {
  inset-inline: 0 75%;
  translate: calc(var(--_way) * 150%) 0;
  opacity: 0.35;
  animation: ui-progress-bar-run calc(var(--ui-duration-slow) * 5) linear infinite;
}
@keyframes ui-progress-bar-run {
  from { opacity: calc(0.35 + 0.65 * var(--ui-moves)); translate: calc(var(--_way) * (150% - var(--ui-moves) * 250%)) 0; }
  to { opacity: calc(0.35 + 0.65 * var(--ui-moves)); translate: calc(var(--_way) * (150% + var(--ui-moves) * 250%)) 0; }
}
@media (forced-colors: active) {
  .ui-progress-bar { border: 1px solid CanvasText; }
  .ui-progress-bar__fill { forced-color-adjust: none; background: Highlight; }
}
@media print { .ui-progress-bar { print-color-adjust: exact; } }
</style>
