<script setup lang="ts">
// What PeriodPicker opens: a year with its months, the quarters at the ends of their rows and the whole
// year below, so that what belongs together lies together. Under it what the period is compared with.
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import { dayOf, monthNames } from '../../dates'
import Field from '../../Field/Field.vue'
import Icon from '../../Icon/Icon.vue'
import { useNow } from '../../now'
import SegmentedControl from '../../SegmentedControl/SegmentedControl.vue'
import { comparedPeriod, daysOf, kindOf, labelOf, monthsOf, periodOf, shiftPeriod, wordsOf, yearName, type Comparison, type Period, type PeriodKind, type PeriodMark } from './period'

const props = defineProps<{
  modelValue: Period
  comparison: Comparison | undefined
  kinds: readonly PeriodKind[]
  marks: ((period: Period) => PeriodMark | undefined) | undefined
  min: Period | undefined
  max: Period | undefined
  starts: number
  /** Why nothing is compared, although it was asked for. */
  missing: string | undefined
}>()
const emit = defineEmits<{ choose: [period: Period]; 'update:comparison': [comparison: Comparison] }>()

const { t, locale } = useI18n()
const now = useNow()
const root = ref<HTMLElement | null>(null)
const name = (period: Period, short = false): string => labelOf(period, t, locale.value, { starts: props.starts, short })
const yearOf = (period: Period): number => Number(periodOf(daysOf(period, props.starts).from, 'year', props.starts))

/** Years alone stand twelve on a page. */
const page = computed(() => (props.kinds.every((kind) => kind === 'year') ? 12 : 1))
const firstOf = (year: number): number => (page.value === 1 ? year : year - (((year - 4) % 12) + 12) % 12)
const year = ref(firstOf(yearOf(props.modelValue)))
const turn = ref<'next' | 'back'>()

const rows = computed<Period[][]>(() => {
  if (page.value > 1) return [0, 3, 6, 9].map((from) => [0, 1, 2].map((index) => String(year.value + from + index)))
  const [months, quarters] = [props.kinds.includes('month'), props.kinds.includes('quarter')]
  const all = monthsOf(String(year.value), props.starts)
  const four = [1, 2, 3, 4].map((quarter) => `${year.value}-Q${quarter}`)
  return [
    ...(months ? four.map((quarter, index) => [...all.slice(3 * index, 3 * index + 3), ...(quarters ? [quarter] : [])]) : quarters ? [four] : []),
    ...(props.kinds.includes('year') ? [[String(year.value)]] : []),
  ]
})
const flat = computed(() => rows.value.flat())

// ---- limits ----
const early = (period: Period): boolean => props.min !== undefined && daysOf(period, props.starts).to < daysOf(props.min, props.starts).from
const late = (period: Period): boolean => props.max !== undefined && daysOf(period, props.starts).from > daysOf(props.max, props.starts).to
/** In words of what can be chosen here: "May 2024", and "2026" where there are only years. */
const limit = (side: 'min' | 'max'): string => name(periodOf(daysOf(props[side]!, props.starts)[side === 'min' ? 'from' : 'to'], smallest.value!, props.starts))
function reasonOf(period: Period): string | undefined {
  return early(period) ? t('ui.notBefore', { day: limit('min') }) : late(period) ? t('ui.notAfter', { day: limit('max') }) : undefined
}
/** The books begin in the middle of it: it can be chosen, and has less in it than its name says. */
const begun = (period: Period): string | undefined => (props.min && daysOf(period, props.starts).from < daysOf(props.min, props.starts).from ? t('ui.notBefore', { day: limit('min') }) : undefined)
const reaches = (by: number): boolean => (by < 0 ? !early(String(year.value - 1)) : !late(String(year.value + page.value)))

function show(by: number, moves = false): boolean {
  if (!reaches(by)) return false
  turn.value = moves ? (by > 0 ? 'next' : 'back') : undefined
  year.value += by * page.value
  return true
}

// ---- what the pointer or the keys stand on ----
const pointed = ref<Period>()
const focused = ref<Period>()
const told = ref<Period>()
/** A quarter or a year shows which months it has, before it is chosen and after. */
const span = computed(() => {
  const period = [pointed.value, focused.value, props.modelValue].find((each) => each !== undefined && kindOf(each) !== 'month')
  return period && page.value === 1 ? daysOf(period, props.starts) : undefined
})
/** The shortest kind there is to choose; the others are sums of it. */
const smallest = computed(() => (['month', 'quarter', 'year'] as const).find((kind) => props.kinds.includes(kind)))
const closed = (period: Period | undefined): boolean => period !== undefined && props.marks?.(period)?.closed === true
/** Closed months are the normal case and lie on one quiet ground, which has its word beside the year. Where another ground lies over it, on the
    chosen one and on the months of a quarter, they carry the lock itself. */
function shutOf(period: Period, row: readonly Period[], covered: boolean) {
  if (!closed(period)) return undefined
  const beside = (by: number): boolean => row.some((each) => each === shiftPeriod(period, by)) && closed(shiftPeriod(period, by))
  return { begins: !beside(-1), ends: !beside(1), lock: covered }
}
const shuts = computed(() => flat.value.some(closed))
const cells = computed(() => rows.value.map((row) => row.map((period) => {
  const { from, to } = daysOf(period, props.starts)
  const [mark, reason, kind] = [props.marks?.(period), reasonOf(period), kindOf(period)]
  // What is not there is no part of the sum: of a quarter in which the books begin only the months from then on.
  const within = span.value !== undefined && from >= span.value.from && to <= span.value.to && reason === undefined
  return {
    period, mark, reason, kind, within,
    shut: shutOf(period, row, within || period === props.modelValue),
    text: kind === 'month' ? monthNames(locale.value, 'short')[Number(period.slice(5)) - 1] : kind === 'quarter' ? period.slice(-2) : page.value > 1 ? yearName(period, props.starts) : t('ui.wholeYear', { year: yearName(period, props.starts) }),
    label: [name(period), ...wordsOf(mark, t), reason ?? begun(period)].filter(Boolean).join(', '),
    chosen: period === props.modelValue,
    sum: kind !== smallest.value,
    current: kind === smallest.value && period === periodOf(dayOf(now.value), kind, props.starts),
  }
})))

/** The one tab stop: where the focus was, else what is chosen, else the first one. */
const stood = ref<Period>()
const stop = computed(() => [stood.value, props.modelValue, periodOf(dayOf(now.value), kindOf(flat.value[0]!), props.starts)].find((period) => period !== undefined && flat.value.includes(period)) ?? flat.value[0])
async function focus(period: Period): Promise<void> {
  stood.value = period
  await nextTick()
  root.value?.querySelector<HTMLElement>(`[data-period="${period}"]`)?.focus()
}

function onKeydown(event: KeyboardEvent): void {
  const period = (event.target as Element).closest<HTMLElement>('[data-period]')?.dataset['period']
  if (period === undefined || event.altKey || event.ctrlKey || event.metaKey) return
  const at = flat.value.indexOf(period)
  const row = rows.value.findIndex((each) => each.includes(period))
  const column = rows.value[row]!.indexOf(period)
  const side = getComputedStyle(event.currentTarget as Element).direction === 'rtl' ? -1 : 1
  /** Over the edge lies the year before or after. */
  const along = (to: number): Period | undefined => {
    if (to >= 0 && to < flat.value.length) return flat.value[to]
    return show(Math.sign(to)) ? flat.value.at(to < 0 ? -1 : 0) : undefined
  }
  const down = (by: number): Period | undefined => {
    const next = rows.value[row + by] ?? (show(by) ? rows.value.at(by < 0 ? -1 : 0) : undefined)
    return next?.[Math.min(column, next.length - 1)]
  }
  const moves: Record<string, () => Period | undefined> = {
    ArrowRight: () => along(at + side),
    ArrowLeft: () => along(at - side),
    ArrowDown: () => down(1),
    ArrowUp: () => down(-1),
    Home: () => rows.value[row]![0],
    End: () => rows.value[row]!.at(-1),
    PageUp: () => (show(-1) ? flat.value[at] : undefined),
    PageDown: () => (show(1) ? flat.value[at] : undefined),
  }
  const move = moves[event.key]
  if (!move) return
  event.preventDefault()
  // The pointer lies where it was left: from here on the line speaks of where the keys are.
  pointed.value = undefined
  const next = move()
  if (next !== undefined) void focus(next)
}
const under = (event: Event): Period | undefined => (event.target as Element).closest<HTMLElement>('[data-period]')?.dataset['period']
function onPoint(event: PointerEvent): void {
  if (event.pointerType !== 'touch') pointed.value = under(event)
}
function press(period: Period, reason: string | undefined): void {
  if (reason === undefined) emit('choose', period)
  else told.value = period
}

// ---- the line below: what the period under the pointer or the keys is about; its name has the same words ----
const speaks = computed(() => Boolean(props.marks || props.min || props.max))
const line = computed(() => {
  // The chosen one as long as it is on the screen.
  const period = [pointed.value, focused.value, told.value, props.modelValue].find((each) => each !== undefined && flat.value.includes(each))
  const mark = period === undefined ? undefined : props.marks?.(period)
  const about = period === undefined ? '' : [mark?.label, reasonOf(period) ?? begun(period)].filter(Boolean).join('. ')
  // At rest: from when, or until when.
  return { mark, period: about && name(period!, true), text: about || (props.min ? t('ui.notBefore', { day: limit('min') }) : props.max ? t('ui.notAfter', { day: limit('max') }) : '') }
})

const comparisons = computed(() => (['none', 'previous', 'year'] as const)
  // For a year the one before and the one a year earlier are the same.
  .filter((value) => value !== 'year' || kindOf(props.modelValue) !== 'year')
  .map((value) => ({ value, label: value === 'none' ? t('ui.compareNone') : name(comparedPeriod(props.modelValue, value)!, true), disabled: value !== 'none' && !comparedPeriod(props.modelValue, value, { min: props.min, starts: props.starts }) })))
const compared = computed(() => (props.comparison === 'year' && kindOf(props.modelValue) === 'year' ? 'previous' : props.comparison))

const title = computed(() => (page.value > 1 ? `${year.value} – ${year.value + 11}` : yearName(String(year.value), props.starts)))
const turns = computed(() => (page.value > 1 ? [t('ui.earlierYears'), t('ui.laterYears')] : [t('ui.previousYear'), t('ui.nextYear')]))

defineExpose({
  /** Shows the chosen period and puts the focus on it. */
  focus: () => {
    turn.value = undefined
    year.value = firstOf(yearOf(props.modelValue))
    void focus(props.modelValue)
  },
})
</script>

<template>
  <div class="ui-period-panel">
    <div ref="root" class="ui-period-panel__year" role="group" :aria-label="t('ui.choosePeriod')" @keydown="onKeydown" @pointermove="onPoint" @pointerleave="pointed = undefined" @focusin="focused = under($event)" @focusout="focused = undefined">
      <div class="ui-period-panel__head">
        <span class="ui-period-panel__title" aria-live="polite">{{ title }}</span>
        <span v-if="shuts" class="ui-period-panel__legend" aria-hidden="true"><Icon name="lock" size="sm" />{{ t('ui.periodClosed') }}</span>
        <Button size="sm" variant="ghost" :label="turns[0]" :disabled="!reaches(-1)" @click="show(-1, true)"><template #icon><Icon name="chevron-left" /></template></Button>
        <Button size="sm" variant="ghost" :label="turns[1]" :disabled="!reaches(1)" @click="show(1, true)"><template #icon><Icon name="chevron-right" /></template></Button>
      </div>
      <div class="ui-period-panel__clip">
        <div :key="year" class="ui-period-panel__rows ui-turn" :data-turn="turn">
          <div v-for="row in cells" :key="row[0]!.period" class="ui-period-panel__row">
            <div v-for="cell in row" :key="cell.period" class="ui-period-panel__cell" :data-within="cell.within || undefined" :data-closed="cell.shut ? '' : undefined" :data-begins="cell.shut?.begins || undefined" :data-ends="cell.shut?.ends || undefined">
              <button
                type="button"
                class="ui-period-panel__period"
                :data-period="cell.period"
                :data-kind="cell.kind"
                :data-sum="cell.sum || undefined"
                :data-current="cell.current || undefined"
                :aria-pressed="cell.chosen"
                :aria-current="cell.current ? 'date' : undefined"
                :aria-disabled="cell.reason !== undefined || undefined"
                :aria-label="cell.label"
                :tabindex="cell.period === stop ? 0 : -1"
                @click="press(cell.period, cell.reason)"
              >{{ cell.text }}<span v-if="cell.mark" class="ui-period-panel__mark" :data-quiet="(cell.shut && !cell.shut.lock) || undefined"><Icon v-if="cell.mark.closed" name="lock" size="sm" /><span v-else class="ui-period-panel__dot" :data-tone="cell.mark.tone" /></span></button>
            </div>
          </div>
        </div>
      </div>
      <p v-if="speaks" class="ui-period-panel__line" aria-hidden="true"><Icon v-if="line.mark?.closed" name="lock" size="sm" /><span v-else-if="line.mark" class="ui-period-panel__dot" :data-tone="line.mark.tone" /><span v-if="line.period" class="ui-period-panel__which">{{ line.period }}</span>{{ line.text }}</p>
    </div>
    <Field v-if="comparison !== undefined" :label="t('ui.compareWith')" :hint="missing" group>
      <SegmentedControl :model-value="compared" :options="comparisons" size="sm" block @update:model-value="emit('update:comparison', $event)" />
    </Field>
  </div>
</template>

<style scoped>
.ui-period-panel { display: grid; gap: var(--ui-space-4); width: 22rem; max-width: 100%; padding: var(--ui-space-4); }
.ui-period-panel__head { display: flex; align-items: center; min-height: var(--ui-control-h-sm); }
.ui-period-panel__title { margin-inline-end: auto; font-weight: var(--ui-weight-semibold); font-variant-numeric: tabular-nums; }
/* The year slides in from its side; the room around it keeps the focus rings. */
.ui-period-panel__clip { margin-inline: calc(-1 * var(--ui-space-1)); padding: var(--ui-space-1); overflow-x: clip; }
.ui-period-panel__rows { display: grid; gap: var(--ui-border-width); }
.ui-period-panel__row { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); }

/* What is closed lies on one ground, so the eye finds what is open; the key beside the year is a piece of it. Mixed from the ink: it can
   be seen in every look, where the ground of a sunken part is nearly that of the panel. */
.ui-period-panel { --_shut: color-mix(in srgb, var(--ui-ink) 9%, transparent); }
.ui-period-panel__cell[data-closed] { background: var(--_shut); }
.ui-period-panel__cell[data-begins] { border-start-start-radius: var(--ui-radius-control); border-end-start-radius: var(--ui-radius-control); }
.ui-period-panel__cell[data-ends] { border-start-end-radius: var(--ui-radius-control); border-end-end-radius: var(--ui-radius-control); }
/* The months of a quarter are one strip that runs into it. */
.ui-period-panel__cell[data-within] { background: color-mix(in srgb, var(--ui-primary) 16%, transparent); }
.ui-period-panel__cell:first-child { border-start-start-radius: var(--ui-radius-control); border-end-start-radius: var(--ui-radius-control); }
.ui-period-panel__cell:last-child { border-start-end-radius: var(--ui-radius-control); border-end-end-radius: var(--ui-radius-control); }

.ui-period-panel__period {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--ui-space-1);
  width: 100%;
  height: var(--ui-control-h);
  padding: 0;
  background: none;
  border: var(--ui-border-width) solid transparent;
  border-radius: var(--ui-radius-control);
  color: var(--ui-ink);
  font-size: var(--ui-text-sm);
  line-height: 1;
}
.ui-period-panel__period .ui-icon { color: var(--ui-muted); }
/* A quarter beside its months, a year below its quarters. */
.ui-period-panel__period[data-sum] { color: var(--ui-ink-2); }
.ui-period-panel__period[data-current] { border-color: var(--ui-accent); font-weight: var(--ui-weight-semibold); }
.ui-period-panel__period[aria-disabled] { color: var(--ui-disabled-ink); cursor: not-allowed; }
.ui-period-panel__period[aria-pressed="true"][aria-pressed] { background: var(--ui-primary); color: var(--ui-on-primary); font-weight: var(--ui-weight-semibold); }
.ui-period-panel__period:is([aria-pressed="true"], [aria-disabled]) .ui-icon { color: inherit; }
.ui-period-panel__period[aria-pressed="true"][data-current] { border-color: var(--ui-primary); box-shadow: inset 0 0 0 var(--ui-border-width) var(--ui-on-primary); }
@media (hover: hover) {
  .ui-period-panel__period:hover:not([aria-pressed="true"], [aria-disabled]) { background: var(--ui-surface-3); color: var(--ui-ink); }
  [data-closed] > .ui-period-panel__period:hover:not([aria-pressed="true"], [aria-disabled]) { background: var(--_shut); }
}
.ui-period-panel__period:active:not([aria-disabled]) { background: var(--ui-primary); color: var(--ui-on-primary); }
.ui-period-panel__period:focus-visible { z-index: 1; outline-offset: 1px; }

/* Every mark of a column on one line, whatever the length of the name before it. */
.ui-period-panel__mark { display: flex; }
.ui-period-panel__mark[data-quiet] { display: none; }
.ui-period-panel__period:not([data-kind="year"]) > .ui-period-panel__mark { position: absolute; inset-inline-start: calc(50% + 1.4em); }
.ui-period-panel__dot { width: 0.3125rem; height: 0.3125rem; background: var(--ui-accent); border-radius: var(--ui-radius-pill); }
.ui-period-panel__dot[data-tone="success"] { background: var(--ui-success); }
.ui-period-panel__dot[data-tone="warning"] { background: var(--ui-warning); }
.ui-period-panel__dot[data-tone="danger"] { background: var(--ui-danger); }
.ui-period-panel__dot[data-tone="info"] { background: var(--ui-info); }
[aria-disabled] .ui-period-panel__dot { background: var(--ui-disabled-ink); }
[aria-pressed="true"] .ui-period-panel__dot { background: var(--ui-on-primary); }

/* There from the start, so nothing jumps when a period has something to say. */
.ui-period-panel__line { display: flex; align-items: center; gap: var(--ui-space-1); min-height: 1lh; margin-block-start: var(--ui-space-2); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.ui-period-panel__line > :is(.ui-icon, .ui-period-panel__dot) { flex: none; margin-inline-end: var(--ui-space-1); color: var(--ui-muted); }
/* A piece of the ground with a lock on it, and its word. An empty square was taken for a box to tick. */
.ui-period-panel__legend { display: flex; align-items: center; gap: var(--ui-space-2); margin-inline-end: var(--ui-space-2); color: var(--ui-ink-2); font-size: var(--ui-text-xs); }
.ui-period-panel__legend > .ui-icon { box-sizing: content-box; padding: 0.125rem var(--ui-space-2); background: var(--_shut); border-radius: var(--ui-radius-sm); }
.ui-period-panel__which { margin-inline-end: var(--ui-space-2); color: var(--ui-muted); white-space: nowrap; }
@media (forced-colors: active) {
  .ui-period-panel__period[aria-pressed="true"][aria-pressed] { background: Highlight; color: HighlightText; forced-color-adjust: none; }
  .ui-period-panel__cell[data-within] { outline: 1px solid Highlight; outline-offset: -1px; }
  .ui-period-panel__dot, .ui-period-panel__dot[data-tone] { background: CanvasText; }
  [aria-pressed="true"] .ui-period-panel__dot[data-tone] { background: HighlightText; }
  /* No grounds here: every closed one has its lock, and only the current one a box. */
  .ui-period-panel__legend { display: none; }
  .ui-period-panel__mark[data-quiet] { display: flex; }
  .ui-period-panel__period:not([data-current]) { border-color: Canvas; }
  .ui-period-panel__period[aria-disabled] { color: GrayText; }
}
</style>
