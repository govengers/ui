<script setup lang="ts">
// RangePicker: from when until when, for a list or a report. A button that says the range, a panel with
// quick choices, two fields and a calendar. In a narrow FilterBar it is a row of its sheet and a chip. The
// value is range.ts; the page adds rangeToConditions(field, range) to its filter.
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAddress } from '../../address'
import Button from '../../Button/Button.vue'
import { dayOf, firstWeekday, type Day, type Weekday } from '../../dates'
import FilterChip from '../../FilterBar/FilterChip.vue'
import FilterRow from '../../FilterBar/FilterRow.vue'
import { useFilterBar } from '../../FilterBar/bar'
import Icon from '../../Icon/Icon.vue'
import { useNow } from '../../now'
import Popover from '../../Popover/Popover.vue'
import Sheet from '../../Sheet/Sheet.vue'
import { useMedia, usePhone } from '../../media'
import { anyTime, calendarRange, clipRange, comparedRange, dayPresets, fromQuery, isAnyTime, labelOf, logPresets, shiftRange, toQuery, type CalendarKey, type Comparison, type RangePreset, type TimeRange } from './range'
import RangePanel from './RangePanel.vue'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  modelValue: TimeRange
  /** What the time is of: "Created". It stands in the button; without it the button says the range alone. */
  label?: string | undefined
  /** The quick choices: names of `range.ts`, `-15m`, or ranges of your own. */
  presets?: readonly RangePreset[] | undefined
  /** `minute` for events with a time: it adds two fields for it. */
  granularity?: 'day' | 'minute' | undefined
  /** A report always has a range: no "Any time" and nothing to clear. */
  required?: boolean | undefined
  /** An arrow on each side: the month before, the seven days before. */
  steps?: boolean | undefined
  /** What the range is compared with; offered as soon as it is not undefined. */
  comparison?: Comparison | undefined
  min?: Day | undefined
  max?: Day | undefined
  firstDay?: Weekday | undefined
  /** Read the range from the address and write it back: `?t=thisMonth`, `?t=2026-12-01..2026-12-14`. A text is the name instead of `t`. */
  syncQuery?: boolean | string | undefined
}>(), { granularity: 'day' })
const emit = defineEmits<{ 'update:modelValue': [range: TimeRange]; 'update:comparison': [comparison: Comparison] }>()

const { t, locale } = useI18n()
const now = useNow()
const today = computed(() => dayOf(now.value))
const first = computed(() => props.firstDay ?? firstWeekday(locale.value))
const phone = usePhone()
const wide = useMedia('(min-width: 62rem)')
const popover = ref<InstanceType<typeof Popover> | null>(null)
const panel = ref<InstanceType<typeof RangePanel> | null>(null)
const sheet = ref(false)
/** The panel is made when somebody opens it first. */
const made = ref(false)

const name = computed(() => props.label ?? t('ui.timeRange'))
const text = computed(() => labelOf(props.modelValue, t, locale.value))
const against = computed(() => (props.comparison ? comparedRange(props.modelValue, props.comparison) : undefined))
const versus = computed(() => (against.value ? labelOf(against.value, t, locale.value, 'short') : ''))
/** The longest name within a year of steps, so the arrow stays under the pointer from May to September. */
function longest(range: TimeRange | undefined, month?: 'short'): string {
  const near = range ? Array.from({ length: 25 }, (_, index) => shiftRange(range, index - 12)) : []
  return near.flatMap((each) => (each ? [labelOf(each, t, locale.value, month)] : [])).reduce((best, name) => (name.length > best.length ? name : best), '')
}
/** For both names together, at their end: a hole beside each of them looks like something missing. */
const room = computed(() => (props.steps ? [longest(props.modelValue), against.value && t('ui.versus', { range: longest(against.value, 'short') })].filter(Boolean).join('  ') : undefined))
const said = computed(() => `${name.value}: ${text.value}${versus.value && `, ${t('ui.comparedWith', { range: versus.value })}`}`)
const clearable = computed(() => !props.required && !isAnyTime(props.modelValue))
const bound = computed(() => ({
  modelValue: props.modelValue, comparison: props.comparison, presets: props.presets ?? (props.granularity === 'minute' ? logPresets : dayPresets),
  minutes: props.granularity === 'minute', required: Boolean(props.required), min: props.min, max: props.max, firstDay: props.firstDay,
}))

// In a bar that is too narrow for it the range stands among the filters, and is taken away with them.
const bar = useFilterBar()
const inSheet = computed(() => bar?.narrow.value === true)
const row = ref<InstanceType<typeof FilterRow> | null>(null)
const nothing = (): void => emit('update:modelValue', anyTime)
bar?.join({ words: () => (inSheet.value && clearable.value ? [`${name.value} ${text.value}`] : []), clear: () => { if (inSheet.value && clearable.value) nothing() } })

/** A press on its button closes it as well; `open()` of the page only opens it. */
async function open(by: 'open' | 'toggle' = 'open'): Promise<void> {
  if (inSheet.value) return row.value?.open()
  made.value = true
  await nextTick()
  panel.value?.reset()
  if (phone.value) sheet.value = true
  else popover.value?.[by]()
}
function choose(range: TimeRange, done: boolean): void {
  if (toQuery(range) !== toQuery(props.modelValue)) emit('update:modelValue', range)
  if (!done) return
  if (inSheet.value) return bar!.back()
  popover.value?.close()
  sheet.value = false
}
function clear(event: MouseEvent): void {
  nothing()
  // The cross goes with the range; the keyboard stays where it was.
  ;(event.currentTarget as HTMLElement).parentElement?.querySelector<HTMLElement>('.ui-range-picker__trigger')?.focus()
}

const beside = computed(() => ([-1, 1] as const).map((by) => {
  const range = shiftRange(props.modelValue, by)
  return range && !(props.min && String(range.to) < props.min) && !(props.max && String(range.from) > props.max) ? range : undefined
}))

/** The days a name has now, as far as they may be. */
function daysOf(key: CalendarKey): TimeRange {
  const range = calendarRange(key, today.value, first.value)
  return clipRange(range, props.min, props.max) ?? range
}
// "Today" is another day after midnight, and "this month" another month: a list that stays open goes along.
watch([today, first, () => props.min, () => props.max], () => {
  const key = props.modelValue.calendar
  if (!key) return
  const range = daysOf(key)
  if (range.from !== props.modelValue.from || range.to !== props.modelValue.to) emit('update:modelValue', range)
}, { immediate: true })

defineExpose({ open: () => open() })

if (props.syncQuery) {
  const { query, write } = useAddress()
  const key = typeof props.syncQuery === 'string' ? props.syncQuery : 't'
  const read = (): TimeRange | undefined => {
    const range = fromQuery(query.value[key], today.value, first.value)
    // A report has both ends, also by a link.
    if (props.required && range && (range.from === '' || (range.to === '' && typeof range.from === 'string' && props.granularity === 'day'))) return undefined
    return range && clipRange(range, props.min, props.max)
  }
  // The address wins on load when it names a range; one without means the initial v-model, and any time is then a word.
  const start = props.modelValue
  const begun = (): TimeRange => (start.calendar ? daysOf(start.calendar) : start)
  const initial = read()
  if (initial) emit('update:modelValue', initial)
  watch(() => query.value[key], () => {
    const range = read() ?? begun()
    if (toQuery(range) !== toQuery(props.modelValue)) emit('update:modelValue', range)
  })
  // The same name with other days, cut to a limit or after midnight, is no news for it.
  watch(() => toQuery(props.modelValue), (text) => write({ [key]: text || (isAnyTime(start) ? undefined : 'any') }))
}
</script>

<template>
  <template v-if="inSheet">
    <FilterRow ref="row" :name="name" :value="isAnyTime(modelValue) ? undefined : text" set><RangePanel v-bind="bound" phone :months="1" @choose="choose" @update:comparison="emit('update:comparison', $event)" /></FilterRow>
    <Teleport v-if="bar!.chips.value" :to="bar!.chips.value"><FilterChip v-if="clearable" :name="name" :words="text" @open="open()" @remove="nothing" /></Teleport>
  </template>
  <div v-else class="ui-range-picker" v-bind="$attrs">
    <Button v-if="steps" variant="ghost" :label="t('ui.timeBefore')" :disabled="!beside[0]" @click="beside[0] && choose(beside[0], false)"><template #icon><Icon name="chevron-left" /></template></Button>
    <Popover ref="popover" :label="name" @open="panel?.focus()">
      <template #trigger="{ expanded }">
        <span class="ui-range-picker__box">
          <Button v-bind="phone ? { 'aria-haspopup': 'dialog', 'aria-expanded': sheet } : expanded" class="ui-range-picker__trigger" :data-clearable="clearable || undefined" :aria-label="said" @click="open('toggle')">
            <template #icon><Icon name="calendar" class="ui-range-picker__sign" /></template>
            <span class="ui-range-picker__text">
              <span v-if="label" class="ui-range-picker__of">{{ label }}</span>
              <span class="ui-range-picker__names" :data-longest="room">
                <span class="ui-range-picker__pair"><span class="ui-range-picker__range">{{ text }}</span><span v-if="versus" class="ui-range-picker__of ui-range-picker__versus">{{ t('ui.versus', { range: versus }) }}</span></span>
              </span>
              <Icon v-if="!clearable" name="chevron-down" size="sm" />
            </span>
          </Button>
          <button v-if="clearable" type="button" class="ui-range-picker__clear" :aria-label="t('ui.clear')" @click="clear"><Icon name="x" size="sm" /></button>
        </span>
      </template>
      <RangePanel v-if="made && !phone" ref="panel" v-bind="bound" :months="wide ? 2 : 1" @choose="choose" @update:comparison="emit('update:comparison', $event)" />
    </Popover>
    <Button v-if="steps" variant="ghost" :label="t('ui.timeAfter')" :disabled="!beside[1]" @click="beside[1] && choose(beside[1], false)"><template #icon><Icon name="chevron-right" /></template></Button>
    <Sheet v-if="phone && made" v-model="sheet" :title="name">
      <RangePanel ref="panel" v-bind="bound" phone :months="1" @choose="choose" @update:comparison="emit('update:comparison', $event)" />
    </Sheet>
  </div>
</template>

<style scoped>
.ui-range-picker { display: inline-flex; align-items: center; gap: var(--ui-space-1); min-width: 0; max-width: 100%; }
.ui-range-picker__box { position: relative; display: inline-flex; min-width: 0; max-width: 100%; }
.ui-range-picker__trigger { flex-shrink: 1; min-width: 0; max-width: 100%; }
/* The cross takes the place of the chevron, so the button keeps its width when a range comes or goes. */
.ui-range-picker__trigger[data-clearable] { padding-inline-end: calc(var(--ui-control-px) + var(--ui-icon-sm) + var(--ui-space-2)); }
.ui-range-picker__trigger :deep(.ui-button__label) { min-width: 0; }
.ui-range-picker__text { display: flex; align-items: center; gap: var(--ui-space-2); line-height: var(--ui-leading-tight); }
.ui-range-picker__text > * { flex: none; }
.ui-range-picker__of { color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
/* As wide as the longest pair of names, which nobody sees. */
.ui-range-picker__text > .ui-range-picker__names { display: grid; flex: 0 1 auto; grid-template-columns: minmax(0, auto); min-width: 0; overflow-x: clip; }
.ui-range-picker__names[data-longest]::after { height: 0; visibility: hidden; content: attr(data-longest); white-space: pre; }
/* Without room the comparison goes to a line of its own; what is still too long is cut. */
.ui-range-picker__pair { display: flex; flex-wrap: wrap; column-gap: var(--ui-space-2); min-width: 0; }
.ui-range-picker__pair > * { max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
/* The sign gives its place to the name on the smallest phones, and where the letters are twice as big. */
@media (max-width: 22rem) {
  .ui-range-picker__sign { display: none; }
}
/* A phone with large letters: the name has a line of its own, the arrows stand under it, and what the time is of above it. */
@media (max-width: 18rem) {
  .ui-range-picker__text { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 var(--ui-space-2); text-align: start; }
  .ui-range-picker__text > * { grid-column: 1; }
  .ui-range-picker__text > .ui-icon { grid-column: 2; grid-row: 1 / span 2; }
  .ui-range-picker { flex-wrap: wrap; }
  .ui-range-picker__box { flex: 1 0 100%; order: -1; }
  .ui-range-picker__trigger { flex-grow: 1; }
}
.ui-range-picker__clear {
  position: absolute;
  inset-block: 0;
  inset-inline-end: 0;
  display: grid;
  place-items: center;
  width: var(--ui-control-h);
  padding: 0;
  background: none;
  border: 0;
  border-radius: var(--ui-radius-button);
  color: var(--ui-muted);
}
@media (hover: hover) {
  .ui-range-picker__clear:hover { color: var(--ui-ink); }
}
</style>
