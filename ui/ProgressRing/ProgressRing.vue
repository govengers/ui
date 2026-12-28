<script setup lang="ts">
// ProgressRing: one share of a whole as a ring, with its percentage and the amounts behind it. It
// never says 0% for something or 100% for not quite everything, and an unknown share is said.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Skeleton from '../Skeleton/Skeleton.vue'
import { percentText } from '../ShareBar/shares'
import { formatPercent } from '../format'

const props = withDefaults(defineProps<{
  /** What the share is of, "Active customers". */
  label: string
  /** 0 to 1, more where more than everything is possible; null: not known. */
  value: number | null
  /** The amounts behind it, "73 of 90". */
  detail?: string | undefined
  /** `sm`: as high as a line of text, for a table cell; the label is then only read out. */
  size?: 'sm' | 'md' | 'lg' | undefined
  /** `ring`: without its words, where a heading beside it says them. They are read out. */
  show?: 'all' | 'ring' | undefined
  /** Why there is no value, in place of "Not known yet". */
  missing?: string | undefined
  loading?: boolean | undefined
}>(), { size: 'md', show: 'all' })

const { t, locale } = useI18n()

/** In hundredths of the ring's width: a line of 3, 5 and 9 px, a thin one of 1, 1.5 and 2 px, and its dashes. Then how short and how long an arc is at the least and at the most, in hundredths of the way round: 2 px and 3 px are seen at 1rem, less is not. */
const sizes = { sm: { stroke: 18, thin: 6.25, dashes: '9 7.667', ends: [5, 92] }, md: { stroke: 9, thin: 2.7, dashes: '4 3.143', ends: [2, 97] }, lg: { stroke: 8, thin: 1.8, dashes: '2 1.571', ends: [2, 97] } } as const
const drawn = computed(() => sizes[props.size])
const stroke = computed(() => drawn.value.stroke)
const radius = computed(() => 50 - stroke.value / 2)

/** Nothing of nothing is no share, 0 / 0, nor is less than nothing. */
const share = computed(() => (props.value === null || !Number.isFinite(props.value) || props.value < 0 ? undefined : props.value))
/** A share that is there stays while it is read again. */
const waits = computed(() => props.loading && share.value === undefined)
/** Of a hundred. What is there is seen, and what is missing is seen too. */
const long = computed(() => {
  const all = Math.min(share.value ?? 0, 1) * 100
  const [least, most] = drawn.value.ends
  return all > 0 && all < 100 ? Math.min(Math.max(all, least), most) : all
})
/** Room at both ends of the arc, so that it ends where it ends also without its colour. */
const gap = computed(() => (long.value > 0 && long.value < 100 ? Math.min(stroke.value * 0.18, (100 - long.value) / 2) : 0))
const percent = computed(() => (share.value === undefined ? undefined : percentText({ width: share.value * 100, percent: Math.round(share.value * 100) }, fraction => formatPercent(fraction, locale.value).replace(/\s/g, '\u202f'))))
const absent = computed(() => props.missing ?? t('ui.notKnown'))
const words = computed(() => (share.value === undefined ? absent.value : props.detail))
const sentence = computed(() => `${props.label}: ${waits.value ? t('ui.loading') : [percent.value, words.value].filter(Boolean).join(', ')}`)
/** Without its words on the page it is one image that says them. */
const image = computed(() => (props.show === 'ring' || props.size === 'sm' ? { role: 'img', 'aria-label': sentence.value } : {}))
</script>

<template>
  <div class="ui-ring" :data-size="size" :style="{ '--thin': drawn.thin }" :aria-busy="loading || undefined" v-bind="image">
    <Skeleton v-if="waits" class="ui-ring__drawing" shape="circle" :style="{ '--stroke': stroke }" />
    <div v-else class="ui-ring__drawing">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle v-if="share === undefined" cx="50" cy="50" :r="radius" pathLength="100" class="ui-ring__unknown" :style="{ strokeDasharray: drawn.dashes }" />
        <template v-else>
          <!-- Both are there from the first paint on, so that each new value is reached from the old one. A full one goes past its start, or a hairline shows there. -->
          <circle cx="50" cy="50" :r="radius" pathLength="100" class="ui-ring__rest" :style="{ strokeDasharray: `0 ${long + gap} ${Math.max(0, 100 - long - 2 * gap)} 200` }" />
          <circle cx="50" cy="50" :r="radius" pathLength="100" class="ui-ring__arc" :stroke-width="stroke" :data-none="long === 0 || undefined" :style="{ strokeDasharray: `${long === 100 ? 101 : long} 200` }" />
        </template>
      </svg>
      <span v-if="size !== 'sm' && percent" class="ui-ring__percent ui-display" :style="{ '--chars': percent.length }">{{ percent }}</span>
    </div>
    <span v-if="size === 'sm' && show === 'all'" class="ui-ring__line"><Skeleton v-if="waits" width="4rem" /><template v-else>{{ words ?? percent }}</template></span>
    <div v-else-if="show === 'all'" class="ui-ring__words">
      <p class="ui-ring__label">{{ label }}</p>
      <Skeleton v-if="waits" width="6rem" />
      <p v-else-if="words" class="ui-ring__detail">{{ words }}</p>
    </div>
    <p v-else-if="share === undefined && !waits" class="ui-ring__detail">{{ absent }}</p>
  </div>
</template>

<style scoped>
.ui-ring { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-3); min-width: 0; font-size: var(--ui-text-sm); line-height: var(--ui-leading); color: var(--ui-ink); }
.ui-ring[data-size="sm"] { display: inline-flex; flex-wrap: nowrap; gap: var(--ui-space-2); font-size: inherit; line-height: inherit; vertical-align: bottom; }
.ui-ring[data-size="lg"] { column-gap: var(--ui-space-5); }

/* The waiting ring too, which would have the size of a waiting face otherwise. */
.ui-ring .ui-ring__drawing { position: relative; display: grid; flex: none; place-items: center; width: 3.5rem; aspect-ratio: 1; }
.ui-ring[data-size="sm"] .ui-ring__drawing { width: 1rem; }
.ui-ring[data-size="lg"] .ui-ring__drawing { width: 7rem; }
.ui-ring svg { position: absolute; inset: 0; width: 100%; height: 100%; max-width: none; overflow: visible; transform: rotate(-90deg); }
/* Clockwise from the top; from right to left the other way round. */
[dir="rtl"] .ui-ring svg { transform: rotate(-90deg) scaleY(-1); }

.ui-ring circle { fill: none; }
/* What is missing is a thin line, what is there a thick one: both are seen at once, in every look and at 1rem. A pale
   band of the same width is not: it is either too pale, or too close to the arc. */
.ui-ring__rest { stroke: var(--ui-border-strong); stroke-width: var(--thin); }
.ui-ring__arc { stroke: var(--ui-chart); }
.ui-ring__rest, .ui-ring__arc { transition: stroke-dasharray calc(var(--ui-moves) * var(--ui-duration-slow)) var(--ui-ease), visibility 0s; }
/* Nothing is no dot at the top; on its way there the arc is still seen. */
.ui-ring__arc[data-none] { visibility: hidden; transition-delay: 0s, calc(var(--ui-moves) * var(--ui-duration-slow)); }
/* Not known: the place of the ring, and nothing in it that could be a zero. */
.ui-ring__unknown { stroke: var(--ui-border-strong); stroke-width: var(--thin); }

/* Inside the ring, however long: about 0.7em to a sign in the widest of the looks. ">99%" is no "<99%" on a right-to-left page. */
.ui-ring__percent { --_fits: calc(2.75rem / (var(--chars) * 0.7)); font-family: var(--ui-font-headline); font-size: min(var(--ui-text-xs), var(--_fits)); white-space: nowrap; unicode-bidi: plaintext; }
.ui-ring[data-size="lg"] .ui-ring__percent { --_fits: calc(5.25rem / (var(--chars) * 0.7)); font-size: min(var(--ui-text-2xl), var(--_fits)); line-height: 1; }
.ui-ring__words { flex: 1 1 0; min-width: 6rem; overflow-wrap: anywhere; }
.ui-ring__label { font-weight: var(--ui-weight-medium); }
.ui-ring__detail { color: var(--ui-muted); }

/* A ring that waits, not a coin. */
.ui-ring__drawing.ui-skeleton { place-items: stretch; mask: radial-gradient(closest-side, transparent calc(100% - var(--stroke) * 2%), black calc(100% - var(--stroke) * 2% + 1px)); }

@media print { .ui-ring circle { print-color-adjust: exact; } }
@media (forced-colors: active) { .ui-ring circle { forced-color-adjust: none; stroke: CanvasText; } }
</style>
