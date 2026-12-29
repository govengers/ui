<script setup lang="ts">
// Figure: one number with its name and, under it, what it is compared with. When the person's own
// action changed it, that line says by how much for a moment; a change by somebody else is a new
// number and nothing more (ui/changed.ts).
import { computed, watch, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../Icon/Icon.vue'
import Skeleton from '../Skeleton/Skeleton.vue'
import { useChanged } from '../changed'
import { formatNumber, formatPercent } from '../format'

const props = withDefaults(defineProps<{
  label: string
  /** null: not known. */
  value: number | null
  format?: ((value: number) => string) | undefined
  /** Quiet behind the number, "pcs". Not with a `format` that has one, like money. */
  unit?: string | undefined
  /** `lg`: the one that leads the page; it takes the whole width. */
  size?: 'sm' | 'md' | 'lg' | undefined
  align?: 'start' | 'end' | undefined
  /** What it was; the label goes on after "more than" and "less than": "in October". */
  compare?: { value: number; label: string } | undefined
  /** The comparison in percent. */
  relative?: boolean | undefined
  /** Which way is good: colours the comparison. Left out, it is neither. */
  better?: 'more' | 'less' | undefined
  /** How a difference is written, where it is not written like the value: "1.3 points". */
  formatDifference?: ((value: number) => string) | undefined
  /** A sentence in place of the comparison. */
  note?: string | undefined
  /** The note says that something is wrong. */
  noteTone?: 'danger' | undefined
  /** Never shows what the person changed, and keeps no line for it. */
  still?: boolean | undefined
  /** Why there is no value, in place of "Not known yet". */
  missing?: string | undefined
  loading?: boolean | undefined
}>(), { size: 'md', align: 'start' })
defineSlots<{ /** A note with a link in it. */ note?: () => unknown }>()

const { t, locale } = useI18n()
const say = (value: number): string => (props.format ?? (amount => formatNumber(amount, locale.value)))(value)
const differ = (value: number): string => (props.formatDifference ?? say)(value)
/** A NaN, from a division by nothing, is not known. */
const read = (value: number | null): number | null => (Number.isFinite(value) ? value : null)
const known = computed(() => (props.loading ? null : read(props.value)))
const text = computed(() => (known.value === null ? '' : say(known.value)))
/** About how wide the number is, in em: in the widest face of the looks a digit has 0.64. The unit is counted apart, for it stops getting smaller. */
const wide = computed(() => [...text.value].reduce((sum, sign) => sum + (/[\d+]/.test(sign) ? 0.65 : /[.,'’\s]/.test(sign) ? 0.33 : /[-€$£¥]/.test(sign) ? 0.75 : 0.95), props.unit ? 0.3 : 0))
/** What is written as zero is no difference: 0.1 + 0.2 is not more than 0.3. */
const nothing = (difference: number): boolean => differ(Math.abs(difference)) === differ(0)

const { before } = useChanged(() => props.value)
const change = computed(() => (props.still || known.value === null || before.value === undefined || before.value === null ? undefined : known.value - before.value))
const changeText = computed(() => (change.value === undefined || !Number.isFinite(change.value) || nothing(change.value) ? undefined : `${change.value > 0 ? '+' : ''}${differ(change.value)}`))
/** Said when it happened and left alone, for taking the words out again would be nothing to say; gone with the number they are about and with its name, also when they come back. */
const said = ref('')
watch(() => [props.value, props.label, props.loading], () => { said.value = '' })
watch(changeText, (now) => { if (now) said.value = `${props.label}: ${text.value}${props.unit ? ` ${props.unit}` : ''} (${now})` })

const difference = computed(() => {
  const by = props.compare === undefined || known.value === null ? Number.NaN : known.value - props.compare.value
  return !Number.isFinite(by) ? undefined : nothing(by) ? 0 : by
})
/** More is never "0% more". */
const percentOf = (share: number): string => (share < 0.0005 ? `<${formatPercent(0.001, locale.value, 1)}` : formatPercent(share, locale.value, 1))
/** A whole number written as it is counts things, "2 fewer"; an amount, a share or a measure is "2 less". */
const counted = (way: number): boolean => Number.isInteger(way) && !props.relative && !props.unit && !props.format && !props.formatDifference
/** A percentage of nothing does not exist: then the amount says it. */
const compared = computed(() => {
  const way = difference.value
  if (way === undefined) return undefined
  const { value, label } = props.compare!
  if (way === 0) return t('ui.sameAs', { label })
  const n = props.relative && value !== 0 ? percentOf(Math.abs(way / value)) : differ(Math.abs(way))
  return t(way > 0 ? 'ui.moreThan' : counted(way) ? 'ui.fewerThan' : 'ui.lessThan', { n, label })
})
const judged = computed(() => (!props.better || !difference.value ? undefined : (difference.value > 0) === (props.better === 'more') ? 'good' : 'bad'))
</script>

<template>
  <div class="ui-figure" :data-size="size" :data-align="align" :aria-busy="loading || undefined">
    <p class="ui-figure__label">{{ label }}</p>
    <Skeleton v-if="loading" class="ui-figure__waiting" />
    <p v-else-if="known === null" class="ui-figure__missing">{{ missing ?? t('ui.notKnown') }}</p>
    <p v-else class="ui-figure__value ui-display" :style="{ '--wide': wide, '--unit': unit?.length ?? 0 }"><bdi>{{ text }}</bdi><span v-if="unit" class="ui-figure__unit">&nbsp;{{ unit }}</span></p>
    <div v-if="!still || compared || note || $slots.note" class="ui-figure__foot">
      <!-- It keeps its room while the difference stands in its place: a note of two lines would move the page twice. -->
      <p v-if="compared" class="ui-figure__rest ui-figure__compared" :data-judged="judged" :data-away="changeText ? '' : undefined"><Icon v-if="difference" :name="difference > 0 ? 'arrow-up' : 'arrow-down'" size="sm" />{{ compared }}</p>
      <p v-else-if="note || $slots.note" class="ui-figure__rest" :data-tone="noteTone" :data-away="changeText ? '' : undefined"><slot name="note">{{ note }}</slot></p>
      <Transition name="ui-swap"><p v-if="changeText" class="ui-figure__change" aria-hidden="true"><bdi>{{ changeText }}</bdi></p></Transition>
    </div>
    <span v-if="!still" class="ui-visually-hidden" role="status">{{ said }}</span>
  </div>
</template>

<style scoped>
.ui-figure { position: relative; display: grid; align-content: start; justify-items: start; min-width: 0; font-size: var(--ui-text-sm); line-height: var(--ui-leading); }
.ui-figure[data-align="end"] { justify-items: end; text-align: end; }
.ui-figure__label { color: var(--ui-muted); }

/* A long amount gets smaller rather than broken: the unit with it, and where that has its least size the number alone. */
.ui-figure__value { font-family: var(--ui-font-headline); font-size: min(var(--_size), 100cqi / (var(--wide) + var(--unit) * 0.33), max(var(--ui-text-md), (100cqi - var(--unit) * 0.85 * var(--ui-text-sm)) / var(--wide))); line-height: var(--ui-leading-tight); color: var(--ui-ink); white-space: nowrap; }
.ui-figure[data-size="sm"] { --_size: var(--ui-text-xl); }
.ui-figure[data-size="md"] { --_size: var(--ui-text-2xl); }
/* The one that leads knows its own width. */
.ui-figure[data-size="lg"] { --_size: var(--ui-text-3xl); container-type: inline-size; width: 100%; font-size: var(--ui-text-md); }
.ui-figure[data-size="lg"] .ui-figure__value { line-height: 1.1; margin-block: var(--ui-space-1) var(--ui-space-2); }
.ui-figure__unit { font-family: var(--ui-font-sans); font-size: max(0.4em, var(--ui-text-sm)); font-weight: var(--ui-weight-normal); letter-spacing: normal; color: var(--ui-muted); }

/* In the place of the number, as high as it is. */
.ui-figure__waiting { align-content: center; width: min(100%, 6em); height: calc(var(--_size) * var(--ui-leading-tight)); font-size: var(--_size); }
.ui-figure__missing { display: grid; align-content: center; min-height: calc(var(--_size) * var(--ui-leading-tight)); color: var(--ui-muted); }

/* Always one line high, so that a difference that comes and goes moves nothing. */
.ui-figure__foot { display: grid; justify-items: inherit; min-height: 1lh; font-size: var(--ui-text-sm); color: var(--ui-muted); }
.ui-figure__foot > * { grid-area: 1 / 1; }
/* On two lines both have some of the words: "ago" does not stand alone. */
.ui-figure__rest { text-wrap: balance; transition: opacity var(--ui-duration-fast) var(--ui-ease-out), visibility var(--ui-duration-fast); }
.ui-figure__rest[data-away] { opacity: 0; visibility: hidden; }
.ui-figure__rest[data-tone="danger"] { color: var(--ui-danger); }
.ui-figure__change { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); white-space: nowrap; }
.ui-figure__compared { display: flex; gap: var(--ui-space-1); }
.ui-figure__compared :deep(svg) { margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); }
.ui-figure__compared[data-judged="good"] { color: var(--ui-success-ink); }
.ui-figure__compared[data-judged="bad"] { color: var(--ui-danger); }
</style>
