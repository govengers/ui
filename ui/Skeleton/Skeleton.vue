<script setup lang="ts">
// Skeleton: a quiet placeholder in the shape of what is loading, shown after --ui-loading-delay and
// hidden from assistive technology. Around the result, with `loading`, it stands in for it and says
// aria-busy; the result then fades in if somebody saw the placeholder, and is simply there if not. Loaded
// anew it keeps the focus that was in the result, and gives it to the first control that comes back.
// width and height are the one place inline style is allowed.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { goOnAt, hold } from '../focus'

const props = withDefaults(defineProps<{
  shape?: 'text' | 'circle' | 'rect' | 'row' | 'card' | 'figure' | undefined
  /** Lines of words: of a `text`, in each `row` or `card`. */
  lines?: number | undefined
  /** How many of a `row`, a `card` or a `figure`. */
  count?: number | undefined
  /** What stands before the words of a `row`. */
  lead?: 'circle' | 'square' | 'none' | undefined
  /** A CSS length, e.g. `12rem` or `40%`. */
  width?: string | undefined
  /** A CSS length; a circle with only a width stays round. */
  height?: string | undefined
  /** Around a result: true shows the shape in its place, false the default slot. */
  loading?: boolean | undefined
}>(), { shape: 'text', count: 1, lead: 'circle', loading: undefined })

defineSlots<{
  /** The result, with `loading`. */
  default?: () => unknown
  /** A shape of your own made of Skeletons, with `loading`. */
  shape?: () => unknown
}>()

const { t } = useI18n()
const usual = { text: 1, circle: 0, rect: 0, row: 2, card: 3, figure: 0 }
const words = computed(() => props.lines ?? usual[props.shape])
const own = computed(() => ({ shape: props.shape, lines: props.lines, count: props.count, lead: props.lead, width: props.width, height: props.height }))

// Before the shape goes: did it show at all? Its opacity knows, whatever delay the look has.
const holder = useTemplateRef<HTMLElement>('holder')
const seen = ref(false)
watch(() => props.loading, (loading) => {
  const shape = holder.value?.querySelector('.ui-skeleton')
  // Loaded anew the old result goes at once: on its way out it could still be reached with the keyboard.
  seen.value = !loading && shape != null && Number(getComputedStyle(shape).opacity) > 0
  // "Try again" goes with the result it stood in: the place holds the focus until something is there.
  const held = document.activeElement
  if (loading && held && holder.value?.contains(held)) void nextTick(() => holder.value && hold(holder.value, true))
  if (loading === false && holder.value === held) void nextTick(() => document.activeElement === held && goOnAt(held))
})
</script>

<template>
  <span v-if="loading === undefined" class="ui-skeleton" :data-shape="shape" :style="{ width, height }" aria-hidden="true">
    <span v-if="shape === 'circle' || shape === 'rect'" class="ui-skeleton__fill" />
    <template v-else-if="shape === 'text'"><span v-for="line in words" :key="line" class="ui-skeleton__line" /></template>
    <template v-else-if="shape === 'row'">
      <span v-for="row in count" :key="row" class="ui-skeleton__row">
        <span v-if="lead !== 'none'" class="ui-skeleton__lead" :data-lead="lead" />
        <span class="ui-skeleton__words"><span v-for="line in words" :key="line" class="ui-skeleton__line" /></span>
        <span class="ui-skeleton__end"><span class="ui-skeleton__line" /></span>
      </span>
    </template>
    <template v-else-if="shape === 'card'">
      <span v-for="card in count" :key="card" class="ui-skeleton__card">
        <span class="ui-skeleton__line" data-part="title" />
        <span class="ui-skeleton__words"><span v-for="line in words" :key="line" class="ui-skeleton__line" /></span>
      </span>
    </template>
    <template v-else-if="shape === 'figure'">
      <span v-for="figure in count" :key="figure" class="ui-skeleton__figure">
        <span v-for="part in (['label', 'value', 'note'] as const)" :key="part" class="ui-skeleton__line" :data-part="part" />
      </span>
    </template>
  </span>
  <div v-else ref="holder" class="ui-skeleton-holder" :aria-busy="loading">
    <Transition name="ui-skeleton" :css="seen">
      <div v-if="loading" class="ui-skeleton-holder__shape">
        <span class="ui-visually-hidden">{{ t('ui.loading') }}</span>
        <slot name="shape"><Skeleton v-bind="own" /></slot>
      </div>
      <div v-else class="ui-skeleton-holder__result"><slot /></div>
    </Transition>
  </div>
</template>

<style scoped>
/* A width of its own never leads out of a narrow box. A picture is as large as an Avatar. */
.ui-skeleton { --_beat: calc(5 * var(--ui-duration-slow)); --_picture: 2.5rem; display: block; max-width: 100%; }
/* Not auto: beside several lines a flex row would stretch it to an egg. */
.ui-skeleton[data-shape="circle"] { flex: none; width: var(--_picture); height: fit-content; aspect-ratio: 1; border-radius: var(--ui-radius-pill); }
.ui-skeleton[data-shape="rect"] { width: 100%; height: var(--ui-space-16); border-radius: var(--ui-radius-control); }

.ui-skeleton__fill { display: block; height: 100%; border-radius: inherit; }

/* A bar is as thick as small letters and holds the line of the text around it: n bars are exactly n
   lines high, in a title as in a note. In a grid, because between blocks the room above one and below the
   other would fall together, and four lines be as high as three. */
.ui-skeleton[data-shape="text"], .ui-skeleton__words, .ui-skeleton__figure { display: grid; }
.ui-skeleton__line { display: block; height: 0.7em; margin-block: calc((1lh - 0.7em) / 2); border-radius: min(var(--ui-radius-sm), 0.35em); }
/* Words do not end at one edge, and a paragraph does not end at the end of its line. */
.ui-skeleton__line:nth-child(3n + 2):not(:last-child) { width: 94%; }
.ui-skeleton__line:nth-child(4n + 3):not(:last-child) { width: 97%; }
.ui-skeleton__line:last-child:not(:only-child) { width: 60%; }

.ui-skeleton__row { display: flex; align-items: center; gap: var(--ui-space-3); padding-block: var(--ui-row-py); }
.ui-skeleton__lead { flex: none; width: var(--_picture); aspect-ratio: 1; border-radius: var(--ui-radius-pill); }
/* Round corners, and never as round as a face: a file is no person. */
.ui-skeleton__lead[data-lead="square"] { border-radius: min(var(--ui-radius-control), 20%); }
.ui-skeleton__words { flex: 1; min-width: 0; font-size: var(--ui-text-sm); }
.ui-skeleton__end { flex: 0 1 4.5rem; min-width: 0; font-size: var(--ui-text-sm); }
/* In a very narrow place the words stay, what stands after them gets shorter. */
.ui-skeleton__row > .ui-skeleton__words { flex: 1 0 40%; }
.ui-skeleton__row { --_words: 9rem; }
.ui-skeleton__row:nth-child(4n + 2) { --_words: 12.5rem; }
.ui-skeleton__row:nth-child(4n + 3) { --_words: 7.5rem; }
.ui-skeleton__row:nth-child(4n) { --_words: 10.5rem; }
/* As long as names are, however wide the list is. */
.ui-skeleton__row .ui-skeleton__words > .ui-skeleton__line { width: min(var(--_words), 62%); }
.ui-skeleton__row .ui-skeleton__words > .ui-skeleton__line + .ui-skeleton__line { width: min(var(--_words) + 5rem, 86%); font-size: var(--ui-text-xs); }
.ui-skeleton__row:nth-child(2n) .ui-skeleton__end > .ui-skeleton__line { width: 70%; margin-inline-start: auto; }

/* The frame of a card is there and stands still, what will be written in it is not. A box, or in some looks a
   section under a rule, as Card.vue reckons it (--ui-card-box). */
.ui-skeleton[data-shape="card"] { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(16rem, 100%), 1fr)); gap: var(--ui-grid-gap); }
/* One alone is as wide as the Card it stands for. */
.ui-skeleton[data-shape="card"]:not(:has(> :nth-child(2))) { grid-template-columns: minmax(0, 1fr); }
.ui-skeleton__card { display: grid; gap: var(--ui-space-3); padding: calc(var(--ui-card-lead) + (var(--ui-card-p) - var(--ui-card-lead)) * var(--ui-card-box)) calc(var(--ui-card-p) * var(--ui-card-box)); background: color-mix(in srgb, var(--ui-card-ground) calc(var(--ui-card-box) * 100%), transparent); border: calc(var(--ui-card-line-w) * var(--ui-card-box)) solid var(--ui-card-line); border-block-start: calc(var(--ui-card-line-w) * var(--ui-card-box) + var(--ui-border-width) * (1 - var(--ui-card-box))) solid color-mix(in srgb, var(--ui-card-line) calc(var(--ui-card-box) * 100%), var(--ui-card-rule)); border-radius: calc(var(--ui-radius-card) * var(--ui-card-box)); box-shadow: var(--ui-card-shadow); color: var(--ui-ink); }
.ui-skeleton__line[data-part="title"] { width: 55%; font-size: var(--ui-text-lg); line-height: var(--ui-leading-tight); }

.ui-skeleton[data-shape="figure"] { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(var(--_least, 6rem), 100%), 1fr)); gap: var(--ui-space-4); }
/* Four stand in one line or two by two, never three and one: under 27rem --_least is half the width. */
.ui-skeleton[data-shape="figure"]:has(> :nth-child(4):last-child) { --_least: max(6rem, min((27rem - 100%) * 999, (100% - var(--ui-space-4)) / 2)); }
.ui-skeleton__line[data-part="label"] { width: 5.5rem; font-size: var(--ui-text-sm); }
.ui-skeleton__line[data-part="value"]:nth-child(n) { width: min(8.5rem, 90%); font-size: var(--ui-text-2xl); line-height: var(--ui-leading-tight); }
.ui-skeleton__line[data-part="note"]:nth-child(n) { width: min(7rem, 80%); font-size: var(--ui-text-sm); }

/* Mixed from the ink of the place it stands in, so it shows on a card, in the navigation, on paper.
   The outline is for forced colours, which take every ground away. */
.ui-skeleton__fill,
.ui-skeleton__line,
.ui-skeleton__lead { background: var(--ui-skeleton); outline: 1px solid transparent; outline-offset: -1px; }

/* Printed before the answer came: a paper without grounds would show nothing at all, as if there were nothing. */
@media print { .ui-skeleton__fill, .ui-skeleton__line, .ui-skeleton__lead { outline-color: currentColor; } }

/* One movement for the whole shape: it comes after the delay, its place held from the start, and then
   breathes slowly. The two are on different elements: with both on one the browser works in every
   frame (60 style passes a second were counted, now none), and that while the page is busy loading. */
.ui-skeleton { transition: opacity var(--ui-duration) var(--ui-ease-out) var(--ui-loading-delay); }
@starting-style { .ui-skeleton { opacity: 0; } }
.ui-skeleton:not([data-shape="card"]) > *,
.ui-skeleton__card > * { animation: ui-skeleton-beat var(--_beat) ease-in-out calc(var(--ui-loading-delay) + 2 * var(--ui-duration)) infinite alternate; }
@keyframes ui-skeleton-beat { to { opacity: calc(1 - 0.35 * var(--ui-moves)); } }

/* Seen: the shape fades where it stands while the result is there already and fades in over it. */
.ui-skeleton-holder { position: relative; }
.ui-skeleton-holder__result { min-width: 0; }
.ui-skeleton-leave-active { position: absolute; inset-block-start: 0; inset-inline: 0; pointer-events: none; transition: opacity var(--ui-duration-fast) var(--ui-ease-out); }
.ui-skeleton-leave-to { opacity: 0; }
.ui-skeleton-enter-active { transition: opacity var(--ui-duration-fast) var(--ui-ease-out); }
.ui-skeleton-enter-from { opacity: 0; }
</style>
