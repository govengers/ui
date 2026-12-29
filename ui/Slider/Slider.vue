<script setup lang="ts" generic="Value extends number | readonly [number, number]">
// Slider: a number somewhere between two ends, or two of them, on native range inputs. The inputs do
// the work unseen (pointer, touch, arrow keys, right to left); track, fill and thumbs are drawn beside them,
// the same in every browser. Two inputs share one track: each is cut off half way to the other thumb, so
// every press and drag lands natively on the nearer one. Attributes land on the input, class and style on the row.
import { computed, ref, useAttrs } from 'vue'
import { useI18n } from 'vue-i18n'
import { useControl, useReset } from '../Field/field'
import { useThumbs } from './thumbs'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  /** One number, or a pair [from, to] for two thumbs. */
  modelValue: Value
  min?: number | undefined
  max?: number | undefined
  step?: number | undefined
  /** Marks under the track, with a word where one helps; five at most. */
  ticks?: readonly (number | { value: number; label: string })[] | undefined
  /** How many lie in each of so many equal parts between the ends, drawn over the track: where it pays to look. */
  bins?: readonly number[] | undefined
  /** How a value is written, shown and said: `value => formatPercent(value / 100, locale)`. */
  format?: ((value: number) => string) | undefined
  /** The page shows the value itself. */
  hideValue?: boolean | undefined
  disabled?: boolean | undefined
  name?: string | undefined
}>(), { min: 0, max: 100, step: 1 })

const emit = defineEmits<{
  /** While it moves. */
  'update:modelValue': [value: Value]
  /** Once it rests, after a drag or when the key is let go: save or load here. */
  change: [value: Value]
}>()

const { t, locale } = useI18n()
const attrs = useAttrs()
const { native } = useControl()
const root = ref<HTMLElement | null>(null)
const inputs = (): HTMLInputElement[] => [...root.value?.querySelectorAll('input') ?? []]

const pair = computed(() => typeof props.modelValue !== 'number')
/** Of a pair the lower one first, also when an address had them the other way round. */
const values = computed<number[]>(() => (typeof props.modelValue === 'number' ? [props.modelValue] : [...props.modelValue as readonly number[]].sort((a, b) => a - b)))
/** Of two thumbs each has a name of its own; the caller's id and name are those of the row. */
const both = computed(() => (pair.value ? { id: native.value['id'] as string | undefined, role: attrs['aria-label'] || attrs['aria-labelledby'] ? 'group' : undefined, 'aria-label': attrs['aria-label'] as string | undefined, 'aria-labelledby': attrs['aria-labelledby'] as string | undefined } : {}))
const each = computed<Record<string, unknown>>(() => ({ ...native.value, required: undefined, ...(pair.value && { id: undefined, 'aria-labelledby': undefined }) }))
const write = computed(() => props.format ?? ((value: number) => new Intl.NumberFormat(locale.value).format(value)))
/** Two amounts break between them, never within one. */
const words = (each: readonly number[]): string => each.map(value => write.value(value).replaceAll(' ', '\u00A0')).join('\u00A0– ')

/** How far along the track, from 0 to 1. */
const share = (value: number): number => (props.max > props.min ? Math.min(1, Math.max(0, (value - props.min) / (props.max - props.min))) : 0)
/** Where the fill begins: at the first of two thumbs, at zero where zero lies between the ends, else at the edge. */
const start = computed(() => (pair.value ? values.value[0] : props.min < 0 && props.max > 0 ? 0 : undefined))
const place = computed(() => {
  const [from, to] = [start.value ?? props.min, values.value.at(-1)!].map(share).sort((a, b) => a - b) as [number, number]
  return { '--ui-slider-from': from, '--ui-slider-to': to, '--ui-slider-half': (from + to) / 2 }
})
/** A word has the room half way to its neighbours, and breaks in it. A figure is never broken: it keeps to the track. */
const marks = computed(() => (props.ticks ?? []).map((tick, index, all) => {
  const { value, label } = typeof tick === 'number' ? { value: tick, label: write.value(tick) } : tick
  const at = share(value)
  const half = (other: typeof tick | undefined, end: number): number => (other === undefined || typeof tick === 'number' ? end : (at + share(typeof other === 'number' ? other : other.value)) / 2)
  return { value, label, figure: typeof tick === 'number' || undefined, place: { '--ui-slider-at': at, '--ui-slider-left': half(all[index - 1], 0), '--ui-slider-right': half(all[index + 1], 1) } }
}))

/** Heights of the bars, the highest 1; what is there at all can be seen. */
const bars = computed(() => { const most = Math.max(1, ...props.bins ?? []); return (props.bins ?? []).map(count => (count > 0 ? Math.max(0.06, count / most) : 0)) })

const { take, moved, release, takeBack, press, letGo, rest, pick } = useThumbs({
  now: () => props.modelValue,
  values: () => values.value,
  move: value => emit('update:modelValue', value),
  rest: value => emit('change', value),
  // The thumb is where the model is: it stopped at the other one, or the parent kept its value.
  settle,
})
function settle(): void {
  inputs().forEach((input, at) => { if (input.valueAsNumber !== values.value[at]) input.value = String(values.value[at]) })
}
useReset(() => inputs()[0]?.form, settle)
async function goTo(value: number): Promise<void> {
  if (!props.disabled) inputs()[await pick(value)]?.focus()
}
</script>

<template>
  <div ref="root" v-bind="both" class="ui-slider" :class="attrs['class']" :style="[place, attrs['style'] as string | undefined]" :dir="attrs['dir'] as string | undefined" :data-disabled="disabled || undefined" :data-joint="(pair && values[0] === values[1]) || undefined" :data-ticks="marks.length > 0 || undefined" :data-bins="bars.length > 0 || undefined">
    <div class="ui-slider__bar">
      <!-- Twice over each other: the chosen part is cut out of the coloured ones, so it follows the thumb within a bar. -->
      <template v-if="bars.length > 0">
        <span v-for="kind in ['all', 'chosen']" :key="kind" class="ui-slider__bins" :data-kind="kind" aria-hidden="true"><i v-for="(high, index) in bars" :key="index" :style="{ height: `${high * 100}%` }" /></span>
      </template>
      <span class="ui-slider__track"><span class="ui-slider__fill" :data-edge="start === undefined || undefined" /></span>
      <template v-for="(value, index) in values" :key="index">
        <input
          v-bind="each"
          type="range"
          class="ui-slider__control"
          :data-thumb="pair ? (index === 0 ? 'from' : 'to') : undefined"
          :name="name"
          :min="min"
          :max="max"
          :step="step"
          :value="value"
          :disabled="disabled"
          :aria-label="pair ? t(index === 0 ? 'ui.from' : 'ui.to') : (each['aria-label'] as string | undefined)"
          :aria-valuetext="write(value)"
          @pointerdown="take"
          @pointerup="release"
          @pointercancel="takeBack"
          @keydown="press"
          @keyup="letGo"
          @blur="letGo"
          @input="moved(index, $event)"
          @change="rest"
        >
        <span class="ui-slider__thumb" :style="{ '--ui-slider-at': share(value) }" />
      </template>
      <template v-for="mark in marks" :key="mark.value">
        <span class="ui-slider__tick" aria-hidden="true" :style="mark.place" />
        <span class="ui-slider__word" :data-figure="mark.figure" aria-hidden="true" :style="mark.place" @click="goTo(mark.value)">{{ mark.label }}</span>
      </template>
    </div>
    <!-- Both ends lie unseen under the value, so the track keeps its length while the digits change. -->
    <span v-if="!hideValue" class="ui-slider__value" aria-hidden="true">
      <span>{{ words(values) }}</span>
      <span class="ui-slider__room">{{ words(values.map(() => min)) }}</span>
      <span class="ui-slider__room">{{ words(values.map(() => max)) }}</span>
    </span>
  </div>
</template>

<style scoped>
.ui-slider {
  --_thumb: var(--ui-space-5);
  --_track: calc(var(--ui-space-1) * 1.5);
  display: flex;
  /* The track keeps a width one can aim on: where large text or a narrow column leave less, the value goes under it. */
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 0 var(--ui-space-4);
  width: 100%;
  font-size: var(--ui-text-sm);
}
@media (pointer: coarse) { .ui-slider { --_thumb: var(--ui-space-6); } }

/* A control's height, and under it the words of the ticks: the inputs lie over all of it but the words, which go to their
   own value. A place on the track is where the middle of the thumb is. */
.ui-slider__bar { position: relative; display: grid; flex: 1 1 8rem; grid-template-rows: var(--ui-control-h); min-width: 0; container-type: inline-size; }

/* The bars stand on the track, from the first place of the thumb to the last. */
.ui-slider[data-bins] { --_bins: var(--ui-space-10); margin-block-start: calc(var(--_bins) - (var(--ui-control-h) - var(--_track)) / 2 + var(--ui-space-1)); }
.ui-slider__bins {
  position: absolute;
  inset-inline: calc(var(--_thumb) / 2);
  top: calc((var(--ui-control-h) - var(--_track)) / 2 - var(--_bins) - 1px);
  display: flex;
  align-items: flex-end;
  gap: 1px;
  height: var(--_bins);
  pointer-events: none;
}
.ui-slider__bins > i { flex: 1; background: var(--ui-chart-quiet); }
.ui-slider__bins[data-kind="chosen"] { clip-path: inset(0 calc((1 - var(--ui-slider-to)) * 100%) 0 calc(var(--ui-slider-from) * 100%)); }
[dir="rtl"] .ui-slider__bins[data-kind="chosen"] { clip-path: inset(0 calc(var(--ui-slider-from) * 100%) 0 calc((1 - var(--ui-slider-to)) * 100%)); }
.ui-slider__bins[data-kind="chosen"] > i { background: var(--ui-accent); print-color-adjust: exact; }

.ui-slider__track {
  position: absolute;
  inset-inline: 0;
  top: calc((var(--ui-control-h) - var(--_track)) / 2);
  height: var(--_track);
  background: var(--ui-track);
  border-radius: var(--ui-radius-pill);
  /* How far it goes has to be seen, at zero above all: the line of a field around a quiet ground. */
  box-shadow: inset 0 0 0 1px var(--ui-border-strong);
}
.ui-slider__fill {
  position: absolute;
  inset-block: 0;
  inset-inline-start: calc(var(--ui-slider-from) * (100% - var(--_thumb)) + var(--_thumb) / 2);
  inset-inline-end: calc((1 - var(--ui-slider-to)) * (100% - var(--_thumb)) + var(--_thumb) / 2);
  background: var(--ui-accent);
  border-radius: inherit;
  print-color-adjust: exact;
}
.ui-slider__fill[data-edge] { inset-inline-start: 0; }

.ui-slider__control {
  position: absolute;
  z-index: 1;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  appearance: none;
  opacity: 0;
  cursor: pointer;
  /* A swipe up or down over it scrolls the page. */
  touch-action: pan-y;
}
/* As wide as the drawn one, so both stand on the same place. */
.ui-slider__control::-webkit-slider-thumb { appearance: none; width: var(--_thumb); height: var(--ui-control-h); }
.ui-slider__control::-moz-range-thumb { width: var(--_thumb); height: var(--ui-control-h); border: 0; }
.ui-slider__control:disabled { cursor: not-allowed; }
/* Two inputs over each other: each ends half way to the other thumb. */
.ui-slider__control[data-thumb] { --_half: calc(var(--ui-slider-half) * (100% - var(--_thumb)) + var(--_thumb) / 2); }
.ui-slider__control[data-thumb="from"] { clip-path: inset(0 calc(100% - var(--_half)) 0 0); }
.ui-slider__control[data-thumb="to"] { clip-path: inset(0 0 0 var(--_half)); }
[dir="rtl"] .ui-slider__control[data-thumb="from"] { clip-path: inset(0 0 0 calc(100% - var(--_half))); }
[dir="rtl"] .ui-slider__control[data-thumb="to"] { clip-path: inset(0 var(--_half) 0 0); }

.ui-slider__thumb {
  --_ring: var(--ui-accent);
  position: absolute;
  top: calc((var(--ui-control-h) - var(--_thumb)) / 2);
  inset-inline-start: calc(var(--ui-slider-at) * (100% - var(--_thumb)));
  width: var(--_thumb);
  height: var(--_thumb);
  /* The part that is held is the light one, in the dark too. */
  background: light-dark(var(--ui-surface), var(--ui-ink));
  border: 2px solid var(--_ring);
  border-radius: var(--ui-radius-pill);
  box-shadow: var(--ui-shadow-sm);
  pointer-events: none;
  transition: scale calc(var(--ui-moves) * var(--ui-duration-spring)) var(--ui-ease-spring), background-color var(--ui-duration-fast) var(--ui-ease), border-color var(--ui-duration-fast) var(--ui-ease);
}
/* Two on one place stand a little apart, or they would look like one. */
.ui-slider[data-joint] .ui-slider__thumb { margin-inline-start: calc(var(--_thumb) * -0.2); }
.ui-slider[data-joint] .ui-slider__thumb ~ .ui-slider__thumb { margin-inline-start: calc(var(--_thumb) * 0.2); }
@media (hover: hover) {
  .ui-slider__control:hover:enabled + .ui-slider__thumb { --_ring: var(--ui-accent-hover); background: light-dark(var(--ui-selected), color-mix(in srgb, var(--ui-accent) 35%, var(--ui-ink))); }
}
/* Held: it fills in the first frame and grows a little, so it is seen around a finger. */
.ui-slider__control:active:enabled + .ui-slider__thumb { z-index: 1; transition-property: scale; background: var(--ui-accent); scale: calc(1 + var(--ui-moves) * 0.15); }
.ui-slider__control:focus-visible + .ui-slider__thumb { z-index: 1; outline: 2px solid var(--ui-focus); outline-offset: 2px; }
.ui-slider__control[aria-invalid="true"] + .ui-slider__thumb { --_ring: var(--ui-danger); }

/* Under the middle of the thumb's place. */
.ui-slider__tick, .ui-slider__word { --_at: calc(var(--ui-slider-at) * (100cqi - var(--_thumb)) + var(--_thumb) / 2); --_down: calc((var(--ui-control-h) + var(--_thumb)) / 2 + 2px); }
.ui-slider__tick { position: absolute; top: var(--_down); inset-inline-start: var(--_at); width: 1px; height: var(--ui-space-1); background: var(--ui-border-strong); }
/* In the middle under its mark, but never out of its room: a long word at either end stays under the track. */
.ui-slider__word {
  --_way: 1;
  --_gap: calc(var(--ui-space-1) / 2);
  position: relative;
  z-index: 1;
  grid-area: 2 / 1;
  width: max-content;
  max-width: calc((var(--ui-slider-right) - var(--ui-slider-left)) * 100cqi - 2 * var(--_gap));
  margin-block-start: calc(var(--_down) + var(--ui-space-1) - var(--ui-control-h));
  margin-inline-start: var(--_at);
  translate: calc(var(--_way) * clamp(var(--ui-slider-left) * 100cqi - var(--_at), -50%, var(--ui-slider-right) * 100cqi - 100% - var(--_at))) 0;
  color: var(--ui-muted);
  font-size: var(--ui-text-xs);
  text-align: center;
  text-wrap: balance;
  overflow-wrap: anywhere;
  cursor: pointer;
}
.ui-slider[data-disabled] .ui-slider__word { cursor: not-allowed; }
/* A figure is small: what can be hit is larger, as far as there is room between the track and what comes below. */
.ui-slider__word::after { --_more: calc(var(--ui-space-1) * 0.75); content: ""; position: absolute; inset: calc(-1 * var(--_more)) 0; }
.ui-slider__word[data-figure]::after { inset-inline: calc(-1 * var(--ui-space-2)); }
@media (pointer: coarse) { .ui-slider__word::after { --_more: var(--ui-space-2); } .ui-slider__word[data-figure]::after { inset-inline: calc(-1 * var(--ui-space-4)); } }
/* A figure in two halves is none. */
.ui-slider__word[data-figure] { white-space: nowrap; }
[dir="rtl"] .ui-slider__word { --_way: -1; }

/* Two long amounts that have no room beside each other in a line of their own stand one under the other. */
.ui-slider__value { display: grid; flex: none; max-width: 100%; margin-inline-start: auto; align-items: center; min-height: var(--ui-control-h); color: var(--ui-ink); font-weight: var(--ui-weight-medium); text-align: end; }
.ui-slider__value > span { grid-area: 1 / 1; }
.ui-slider__room { visibility: hidden; }

.ui-slider[data-disabled] > .ui-slider__bar { opacity: var(--ui-disabled-opacity); }
.ui-slider[data-disabled] > .ui-slider__value { color: var(--ui-placeholder); }

/* Windows contrast themes replace every ground: the state is drawn in the system's own colours. */
@media (forced-colors: active) {
  .ui-slider__track { border: 1px solid ButtonText; }
  .ui-slider__tick { background: ButtonText; forced-color-adjust: none; }
  .ui-slider__control:focus-visible + .ui-slider__thumb { outline-color: CanvasText; }
  .ui-slider__fill, .ui-slider__thumb, .ui-slider__bins > i { forced-color-adjust: none; }
  .ui-slider__bins > i { background: GrayText; }
  .ui-slider__fill { background: Highlight; }
  /* The system's Highlight may let through what lies under it. */
  .ui-slider__bins[data-kind="chosen"] > i { background: linear-gradient(Highlight, Highlight) Canvas; }
  .ui-slider__thumb { background: Canvas; border-color: Highlight; }
  .ui-slider[data-disabled] > .ui-slider__value { color: GrayText; }
}
</style>
