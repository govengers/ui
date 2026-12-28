<script setup lang="ts" generic="Value extends number | readonly [number, number]">
// Slider: a number somewhere between two ends, or two of them, on native range inputs. The inputs do
// the work unseen (pointer, touch, arrow keys, right to left); track, fill and thumbs are drawn beside them,
// the same in every browser. Two inputs share one track: each is cut off half way to the other thumb, so
// every press and drag lands natively on the nearer one. Attributes land on the input, class and style on the row.
import { computed, nextTick, ref, useAttrs } from 'vue'
import { useI18n } from 'vue-i18n'
import { useField } from '../Field/field'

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
  /** Once it rests: save or load here. */
  change: [value: Value]
}>()

const { t, locale } = useI18n()
const attrs = useAttrs()
const others = computed(() => Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'class' && key !== 'style')))
const field = useField()
const root = ref<HTMLElement | null>(null)

const pair = computed(() => typeof props.modelValue !== 'number')
const values = computed<number[]>(() => (typeof props.modelValue === 'number' ? [props.modelValue] : [...props.modelValue as readonly number[]]))
const write = computed(() => props.format ?? ((value: number) => new Intl.NumberFormat(locale.value).format(value)))
const words = (each: readonly number[]): string => each.map(value => write.value(value)).join(' – ')

/** How far along the track, from 0 to 1. */
const share = (value: number): number => (props.max > props.min ? Math.min(1, Math.max(0, (value - props.min) / (props.max - props.min))) : 0)
/** Where the fill begins: at the first of two thumbs, at zero where zero lies between the ends, else at the edge. */
const start = computed(() => (pair.value ? values.value[0] : props.min < 0 && props.max > 0 ? 0 : undefined))
const place = computed(() => {
  const [from, to] = [start.value ?? props.min, values.value.at(-1)!].map(share).sort((a, b) => a - b) as [number, number]
  return { '--ui-slider-from': from, '--ui-slider-to': to, '--ui-slider-half': (from + to) / 2 }
})
const marks = computed(() => (props.ticks ?? []).map(tick => (typeof tick === 'number' ? { value: tick, label: write.value(tick) } : tick)))

/** Heights of the bars, the highest 1; what is there at all can be seen. */
const bars = computed(() => { const most = Math.max(1, ...props.bins ?? []); return (props.bins ?? []).map(count => (count > 0 ? Math.max(0.06, count / most) : 0)) })

/** What the inputs say now; one thumb stops at the other. */
function read(index: number, input: HTMLInputElement): Value {
  const value = input.valueAsNumber
  if (!pair.value) return value as Value
  const other = values.value[1 - index]!
  return (index === 0 ? [Math.min(value, other), other] : [other, Math.max(value, other)]) as unknown as Value
}
async function onInput(index: number, event: Event): Promise<void> {
  emit('update:modelValue', read(index, event.target as HTMLInputElement))
  // The thumb is where the model is: it stopped at the other one, or the parent kept its value.
  await nextTick()
  root.value?.querySelectorAll('input').forEach((input, at) => { if (input.valueAsNumber !== values.value[at]) input.value = String(values.value[at]) })
}

// A swipe that began on the track and became a scroll of the page has already moved the thumb: it goes back.
let held: Value | undefined
function letGo(): void {
  if (held !== undefined && String(held) !== String(props.modelValue)) emit('update:modelValue', held)
}
</script>

<template>
  <div ref="root" class="ui-slider" :class="attrs['class']" :style="[place, attrs['style'] as string | undefined]" :data-disabled="disabled || undefined" :data-ticks="marks.length > 0 || undefined" :data-bins="bars.length > 0 || undefined">
    <div class="ui-slider__bar">
      <!-- Twice over each other: the chosen part is cut out of the coloured ones, so it follows the thumb within a bar. -->
      <template v-if="bars.length > 0">
        <span v-for="kind in ['all', 'chosen']" :key="kind" class="ui-slider__bins" :data-kind="kind" aria-hidden="true"><i v-for="(high, index) in bars" :key="index" :style="{ height: `${high * 100}%` }" /></span>
      </template>
      <span class="ui-slider__track"><span class="ui-slider__fill" :data-edge="start === undefined || undefined" /></span>
      <template v-for="(value, index) in values" :key="index">
        <input
          v-bind="others"
          :id="pair ? undefined : field?.id"
          type="range"
          class="ui-slider__control"
          :data-thumb="pair ? (index === 0 ? 'from' : 'to') : undefined"
          :name="name"
          :min="min"
          :max="max"
          :step="step"
          :value="value"
          :disabled="disabled"
          :aria-label="pair ? t(index === 0 ? 'ui.from' : 'ui.to') : (attrs['aria-label'] as string | undefined)"
          :aria-valuetext="write(value)"
          :aria-describedby="field?.describedBy.value"
          :aria-invalid="field?.invalid.value || undefined"
          @pointerdown="held = modelValue"
          @pointercancel="letGo"
          @input="onInput(index, $event)"
          @change="emit('change', read(index, $event.target as HTMLInputElement))"
        >
        <span class="ui-slider__thumb" :style="{ '--ui-slider-at': share(value) }" />
      </template>
      <span v-for="mark in marks" :key="mark.value" class="ui-slider__tick" aria-hidden="true" :style="{ '--ui-slider-at': share(mark.value) }">
        <span class="ui-slider__word" :data-edge="share(mark.value) === 0 ? 'start' : share(mark.value) === 1 ? 'end' : undefined">{{ mark.label }}</span>
      </span>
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
  align-items: flex-start;
  gap: var(--ui-space-4);
  width: 100%;
  font-size: var(--ui-text-sm);
}
@media (pointer: coarse) { .ui-slider { --_thumb: var(--ui-space-6); } }

/* A control's height, all of it to be pressed. A place on the track is where the middle of the thumb is. */
.ui-slider__bar { position: relative; flex: 1; min-width: 0; height: var(--ui-control-h); }
.ui-slider[data-ticks] { margin-block-end: calc(1lh * 0.9); }

/* The bars stand on the track, from the first place of the thumb to the last. */
.ui-slider[data-bins] { --_bins: var(--ui-space-10); margin-block-start: calc(var(--_bins) - (var(--ui-control-h) - var(--_track)) / 2 + var(--ui-space-1)); }
.ui-slider__bins {
  position: absolute;
  inset-inline: calc(var(--_thumb) / 2);
  bottom: calc((100% + var(--_track)) / 2 + 1px);
  display: flex;
  align-items: flex-end;
  gap: 1px;
  height: var(--_bins);
  pointer-events: none;
}
.ui-slider__bins > i { flex: 1; background: var(--ui-track); }
.ui-slider__bins[data-kind="chosen"] { clip-path: inset(0 calc((1 - var(--ui-slider-to)) * 100%) 0 calc(var(--ui-slider-from) * 100%)); }
[dir="rtl"] .ui-slider__bins[data-kind="chosen"] { clip-path: inset(0 calc(var(--ui-slider-from) * 100%) 0 calc((1 - var(--ui-slider-to)) * 100%)); }
/* Quieter than the track: what can be moved leads. */
.ui-slider__bins[data-kind="chosen"] > i { background: color-mix(in srgb, var(--ui-accent) 50%, transparent); print-color-adjust: exact; }

.ui-slider__track {
  position: absolute;
  inset-inline: 0;
  top: calc((100% - var(--_track)) / 2);
  height: var(--_track);
  background: var(--ui-track);
  border-radius: var(--ui-radius-pill);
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
  top: calc((100% - var(--_thumb)) / 2);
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
@media (hover: hover) {
  .ui-slider__control:hover:enabled + .ui-slider__thumb { --_ring: var(--ui-accent-hover); background: light-dark(var(--ui-selected), color-mix(in srgb, var(--ui-accent) 35%, var(--ui-ink))); }
}
/* Held: it fills and grows a little, so it is seen around a finger. */
.ui-slider__control:active:enabled + .ui-slider__thumb { z-index: 1; background: var(--ui-accent); scale: calc(1 + var(--ui-moves) * 0.15); }
.ui-slider__control:focus-visible + .ui-slider__thumb { z-index: 1; outline: 2px solid var(--ui-focus); outline-offset: 2px; }
.ui-slider__control[aria-invalid="true"] + .ui-slider__thumb { --_ring: var(--ui-danger); }

/* A point under the middle of the thumb's place; the mark and the word hang on it. */
.ui-slider__tick {
  --_way: 1;
  position: absolute;
  top: calc(50% + var(--_thumb) / 2 + 2px);
  inset-inline-start: calc(var(--ui-slider-at) * (100% - var(--_thumb)) + var(--_thumb) / 2);
  color: var(--ui-muted);
  font-size: var(--ui-text-xs);
  white-space: nowrap;
}
[dir="rtl"] .ui-slider__tick { --_way: -1; }
.ui-slider__tick::before { content: ""; position: absolute; width: 1px; height: var(--ui-space-1); background: var(--ui-border-strong); }
/* In the middle under its mark; a long word at either end stays over the track. */
.ui-slider__word { position: absolute; top: var(--ui-space-1); inset-inline-start: 0; translate: calc(var(--_way) * -50%) 0; }
.ui-slider__word[data-edge="start"] { translate: calc(var(--_way) * max(-50%, var(--_thumb) / -2)) 0; }
.ui-slider__word[data-edge="end"] { translate: calc(var(--_way) * min(-50%, -100% + var(--_thumb) / 2)) 0; }

.ui-slider__value { display: grid; flex: none; align-items: center; height: var(--ui-control-h); color: var(--ui-ink); font-weight: var(--ui-weight-medium); text-align: end; white-space: nowrap; }
.ui-slider__value > span { grid-area: 1 / 1; }
.ui-slider__room { visibility: hidden; }

.ui-slider[data-disabled] > .ui-slider__bar { opacity: var(--ui-disabled-opacity); }
.ui-slider[data-disabled] > .ui-slider__value { color: var(--ui-placeholder); }

/* Windows contrast themes replace every ground: the state is drawn in the system's own colours. */
@media (forced-colors: active) {
  .ui-slider__track { border: 1px solid ButtonText; }
  .ui-slider__tick::before { background: ButtonText; }
  .ui-slider__fill, .ui-slider__thumb, .ui-slider__bins > i { forced-color-adjust: none; }
  .ui-slider__bins > i { background: GrayText; }
  .ui-slider__fill { background: Highlight; }
  /* The system's Highlight may let through what lies under it. */
  .ui-slider__bins[data-kind="chosen"] > i { background: linear-gradient(Highlight, Highlight) Canvas; }
  .ui-slider__thumb { background: Canvas; border-color: Highlight; }
  .ui-slider[data-disabled] > .ui-slider__value { color: GrayText; }
}
</style>
