<script lang="ts">
import type { DrawnSeries } from './chart'

/** One name with its value, and the mark it belongs to. The total has none. */
export interface ReadLine extends Partial<Pick<DrawnSeries, 'draw' | 'dashed' | 'compare'>> {
  key: string
  label: string
  text: string
  tone?: DrawnSeries['tone'] | 'level' | undefined
  /** The one whose value leads above: only its name is needed, to tell it from what it is compared with. */
  leads?: boolean | undefined
  /** Not there yet. It is not seen and keeps its room. */
  waits?: boolean | undefined
}
</script>

<script setup lang="ts">
// What is read in a Chart, above the plot: the figure that leads with its category, and the names with
// their values. Five and more names are buttons: one is pressed to follow it alone.
defineProps<{
  /** The value of the only series, or the total of the period. */
  figure?: string | undefined
  when?: string | undefined
  /** The other text that can stand here. It is not seen and keeps its room. */
  instead?: { figure?: string | undefined; when?: string | undefined } | undefined
  /** What stands here is no value of a category: what is beside such a value belongs to the other text. */
  resting?: boolean | undefined
  large?: boolean | undefined
  lines: readonly ReadLine[]
  /** As wide as the widest value, so nothing beside it moves while the reading does. */
  room?: string | undefined
  /** The names can be pressed. */
  choose?: boolean | undefined
  /** The key of the one that is pressed. */
  chosen?: string | undefined
}>()
defineSlots<{
  /** Beside the value of a category. */
  default?: () => unknown
}>()
const emit = defineEmits<{ choose: [key: string]; point: [key: string | undefined] }>()
</script>

<template>
  <div class="ui-chart-reading">
    <div class="ui-chart__leads">
      <p class="ui-chart__lead">
        <b v-if="figure !== undefined" class="ui-chart__figure" :class="{ 'ui-display': large }" :style="{ minWidth: large ? undefined : room }">{{ figure }}</b>{{ ' ' }}
        <span>{{ when }}</span>{{ ' ' }}
        <span v-if="$slots.default && !resting" class="ui-chart__beside"><slot /></span>
      </p>
      <p v-if="instead" class="ui-chart__lead" data-instead aria-hidden="true">
        <b v-if="instead.figure !== undefined" class="ui-chart__figure" :class="{ 'ui-display': large }" :style="{ minWidth: large ? undefined : room }">{{ instead.figure }}</b> <span>{{ instead.when }}</span>
        <span v-if="$slots.default && resting" class="ui-chart__beside"><slot /></span>
      </p>
    </div>
    <ul v-if="lines.length > 0" class="ui-chart__list">
      <li v-for="line in lines" :key="line.key" :data-level="line.tone === 'level' || undefined" :data-leads="line.leads || undefined" :data-waits="line.waits || undefined" :aria-hidden="line.waits || undefined">
        <component
          :is="choose && line.tone ? 'button' : 'span'" class="ui-chart__name" :type="choose && line.tone ? 'button' : undefined" :aria-pressed="choose && line.tone ? line.key === chosen : undefined"
          v-on="choose && line.tone ? { click: () => emit('choose', line.key), pointerenter: () => emit('point', line.key), pointerleave: () => emit('point', undefined) } : {}"
        ><span v-if="line.tone" class="ui-chart__key" :data-tone="line.tone" :data-draw="line.draw" :data-dashed="line.dashed || undefined" :data-compare="line.compare" />{{ line.label }} <b v-if="!line.leads" :style="{ minWidth: line.tone === 'level' ? undefined : room }">{{ line.text }}</b></component>
      </li>
    </ul>
  </div>
</template>

<style scoped src="./Chart.tones.css"></style>
<style scoped src="./Chart.key.css"></style>
<style scoped>
.ui-chart-reading { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--ui-space-1) var(--ui-space-5); }
/* A minus sign stays in front of its figure on a right-to-left page. */
.ui-chart-reading b { display: inline-block; color: var(--ui-ink); font-weight: var(--ui-weight-semibold); unicode-bidi: plaintext; }
/* A paragraph of its own starts at its own side, which is the left. */
[dir="rtl"] .ui-chart-reading b { text-align: right; }
.ui-chart__leads { display: grid; min-width: 0; }
.ui-chart__lead[data-instead] { visibility: hidden; }
.ui-chart__lead { grid-area: 1 / 1; min-width: 0; align-content: start; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--ui-space-2); }
.ui-chart__beside { display: flex; }
.ui-chart__lead .ui-chart__figure { font-family: var(--ui-font-headline); font-size: var(--ui-text-md); }
.ui-chart__list { display: flex; flex-wrap: wrap; gap: var(--ui-space-1) var(--ui-space-5); margin: 0; padding: 0; list-style: none; }
.ui-chart__list > [data-waits] { visibility: hidden; }
.ui-chart__name { display: inline-flex; align-items: baseline; gap: var(--ui-space-1); }

/* A name that can be pressed looks like the others until somebody comes near it; its ground stands
   outside the text, so the names keep their places and their edge. */
button.ui-chart__name { margin: calc(-1 * var(--ui-space-1)) calc(-1 * var(--ui-space-2)); padding: var(--ui-space-1) var(--ui-space-2); border: 0; border-radius: var(--ui-radius-sm); background: none; color: inherit; font: inherit; text-align: start; }
@media (hover: hover) { button.ui-chart__name:hover { background: var(--ui-surface-2); } }
button.ui-chart__name[aria-pressed="true"] { background: var(--ui-selected); color: var(--ui-on-selected); }
button.ui-chart__name[aria-pressed="true"] b { color: inherit; }
@media (pointer: coarse) { button.ui-chart__name { margin-block: 0; align-items: center; min-height: var(--ui-touch-min); } }

/* The one chart that leads a page. */
.ui-chart[data-size="figure"] .ui-chart__lead { flex-direction: column; align-items: flex-start; font-size: var(--ui-text-sm); }
.ui-chart[data-size="figure"] .ui-chart__lead .ui-chart__figure { font-size: clamp(var(--ui-text-2xl), 9cqi, var(--ui-text-3xl)); line-height: 1.1; }
/* A line of its own there, also at a category that has nothing in it. */
.ui-chart[data-size="figure"] .ui-chart__beside { min-height: 1lh; }

/* The total of the period leads: the value of one month beside it would be read as a part of the same sentence. */
.ui-chart[data-resting] .ui-chart__list li:not([data-level]) b { visibility: hidden; }
/* Names stand at the lines where there is room. */
@container (min-width: 30rem) { .ui-chart__list [data-level], .ui-chart[data-named] .ui-chart__list [data-leads] { display: none; } .ui-chart[data-named][data-resting] .ui-chart__list { visibility: hidden; } }

@media (forced-colors: active) {
  button.ui-chart__name[aria-pressed="true"] { forced-color-adjust: none; background: Highlight; color: HighlightText; }
  button.ui-chart__name[aria-pressed="true"] .ui-chart__key { color: inherit; }
}
</style>
