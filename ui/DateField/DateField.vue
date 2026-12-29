<script setup lang="ts">
// DateField: a day, typed as people write it ("28.12.", "2812", "next fri") or pressed in the calendar
// behind the button. Typing is the first way: it takes less time than finding a day among 42. The
// value is a text like '2026-12-28', see ui/dates.ts.
import { computed, nextTick, ref, useAttrs, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Calendar from '../Calendar/Calendar.vue'
import type { DayMark } from '../Calendar/calendar'
import { dayOf, dayShape, formatDay, isDay, plus, type Day, type Weekday } from '../dates'
import { useField } from '../Field/field'
import Icon from '../Icon/Icon.vue'
import Input from '../Input/Input.vue'
import { useNow } from '../now'
import Popover from '../Popover/Popover.vue'
import { parseDay } from './parse'
import { useTyped } from './typed'
import TypedProblem from './TypedProblem.vue'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  modelValue?: Day | null | undefined
  name?: string | undefined
  /** Without it the order of the parts: "mm/dd/yyyy". */
  placeholder?: string | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  size?: 'sm' | 'md' | 'lg' | undefined
  min?: Day | undefined
  max?: Day | undefined
  /** The first day of a span that ends here: a date without a year is the first one from that day on. */
  after?: Day | undefined
  /** The last day of a span that begins here: a date without a year is the last one until that day. */
  before?: Day | undefined
  /** Why a day cannot be taken: "November is closed". */
  blocked?: ((day: Day) => string | undefined) | undefined
  /** What is special about a day, for the calendar. */
  marks?: ((day: Day) => DayMark | undefined) | undefined
  /** Days one press away under the calendar: "In 30 days". */
  choices?: readonly { label: string; day: Day }[] | undefined
  weekNumbers?: boolean | undefined
  firstDay?: Weekday | undefined
  /** The country, where the language of the page does not say it: `de` in an English application writes
      28.12.2026 and begins the week on Monday. */
  region?: string | undefined
  /** `false`: no calendar, only typing. */
  calendar?: boolean | undefined
}>(), { modelValue: null, size: 'md', calendar: true })

const emit = defineEmits<{
  'update:modelValue': [day: Day | null]
  /** While somebody types: the day it would be, null when it is none or the typing is over. */
  understood: [day: Day | null]
}>()

const { t, locale } = useI18n()
const attrs = useAttrs()
const now = useNow()
const region = computed(() => props.region ?? locale.value)
const today = computed(() => dayOf(now.value))
const control = useTemplateRef<InstanceType<typeof Input>>('control')
const popover = useTemplateRef<InstanceType<typeof Popover>>('popover')
const month = useTemplateRef<InstanceType<typeof Calendar>>('month')

function refuse(day: Day | undefined, typed = ''): string | undefined {
  if (day === undefined) return t('ui.dayUnknown', { example: formatDay(today.value, region.value) })
  const early = Boolean(props.min && day < props.min)
  if (!early && !(props.max && day > props.max)) return props.blocked?.(day)
  const limit = early ? t('ui.notBefore', { day: formatDay(props.min!, region.value) }) : t('ui.notAfter', { day: formatDay(props.max!, region.value) })
  // 12/28/28 was read as 2028: who was born in 1928 is told how to say so.
  return `${limit}.${/^(\d{6}|\d{1,2}\D+\d{1,2}\D+\d{2})$/.test(typed) ? ` ${t('ui.yearInFull')}` : ''}`
}
/** The first day from one on that can be taken, in this direction; within a year. */
function free(from: Day, way: 1 | -1): Day | undefined {
  return Array.from({ length: 366 }, (_, index) => plus(from, { days: way * index })).find((day) => isDay(day) && refuse(day) === undefined)
}
const { id, text, read, reading, heard, understood, problem, type, commit, step, enter, choose: take, on } = useTyped({
  value: () => props.modelValue || null,
  parse: (typed) => parseDay(typed, { locale: locale.value, region: region.value, today: today.value, min: props.min, max: props.max, after: props.after, before: props.before }),
  write: (day) => formatDay(day, region.value),
  refuse,
  take: (day) => emit('update:modelValue', day),
  control,
})

watch(understood, (day) => emit('understood', day ?? null))

/** "Open the calendar, Due": three dates in a form have three of these buttons. */
const field = useField()
const about = (words: string): string => [words, field?.label.value || attrs['aria-label']].filter(Boolean).join(', ')

const shape = computed(() => dayShape(region.value))
const pattern = computed(() => {
  const [d, m, y] = t('ui.dateLetters').split(' ') as [string, string, string]
  const { order, separator } = shape.value
  return [...order].map((part) => (part === 'd' ? d.repeat(2) : part === 'm' ? m.repeat(2) : y.repeat(4))).join(separator)
})

function onKeydown(event: KeyboardEvent): void {
  if (event.isComposing) return
  if (event.key === 'Escape') return on.escape(event)
  if (event.key === 'Enter') return enter()
  if (event.key === 'ArrowDown' && event.altKey) {
    event.preventDefault()
    commit()
    return void open()
  }
  const by = ({ ArrowUp: { days: 1 }, ArrowDown: { days: -1 }, PageUp: { months: 1 }, PageDown: { months: -1 } } as const)[event.key]
  if (!by || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || props.readonly || props.disabled) return
  event.preventDefault()
  // Over the days that cannot be taken; an empty field begins with today, or the nearest day there is.
  step(() => {
    if (read.value !== undefined) return free(plus(read.value, by), Object.values(by)[0]!)
    const day = props.min && today.value < props.min ? props.min : props.max && today.value > props.max ? props.max : today.value
    return free(day, 1) ?? free(day, -1)
  })
}

const shortcuts = computed(() => (props.choices ?? []).filter(({ day }) => refuse(day) === undefined))
function choose(day: Day): void {
  take(day)
  popover.value?.close()
}
/** The calendar is made when somebody asks for it first: a table may hold a hundred of these fields. */
const made = ref(false)
const root = ref<HTMLElement | null>(null)
/** In a form on a phone the calendar has the edges of the field; under a long field it keeps its size. */
const fits = ref(false)
/** A press on its button closes it as well; `open()` of the page only opens it. */
async function open(by: 'open' | 'toggle' = 'open'): Promise<void> {
  if (!props.calendar || props.readonly || props.disabled) return
  made.value = true
  fits.value = (root.value?.offsetWidth ?? 0) < 400
  await nextTick()
  popover.value?.[by]()
}

defineExpose({
  focus: () => control.value?.focus(),
  /** Opens the calendar. */
  open: () => open(),
})
</script>

<template>
  <div ref="root" class="ui-date-field" :class="attrs['class']" :style="attrs['style'] as string | undefined">
    <Popover ref="popover" :label="about(t('ui.chooseDay'))" :match-width="fits" whole @open="month?.focus()">
      <template #trigger="{ expanded }">
        <Input
          ref="control"
          autocomplete="off"
          v-bind="{ ...attrs, class: undefined, style: undefined }"
          class="ui-date-field__input"
          :inputmode="(attrs['inputmode'] as 'text' | undefined) ?? (shape.separator === '.' ? 'decimal' : undefined)"
          spellcheck="false"
          :model-value="text"
          :name="name"
          :placeholder="placeholder ?? pattern"
          :disabled="disabled"
          :readonly="readonly"
          :size="size"
          @update:model-value="type"
          @keydown="onKeydown"
          @focus="on.focus"
          @mousedown="on.mousedown"
          @blur="commit"
        >
          <template v-if="(calendar && !readonly) || reading" #suffix>
            <button v-if="calendar && !readonly" type="button" class="ui-date-field__open" v-bind="expanded" :aria-label="about(t('ui.openCalendar'))" :disabled="disabled" @click="open('toggle')"><Icon name="calendar" /></button>
            <!-- The month as a word: who is not sure whether the 3 is the day is not helped by another 3. -->
            <span v-if="reading" class="ui-date-field__reading" aria-hidden="true">{{ formatDay(reading, locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) }}</span>
          </template>
        </Input>
      </template>
      <div v-if="made" class="ui-date-field__panel">
        <Calendar ref="month" class="ui-date-field__calendar" :model-value="understood ?? (modelValue || null)" :min="min" :max="max" :blocked="blocked" :marks="marks" :week-numbers="weekNumbers" :first-day="firstDay" :region="region" @update:model-value="choose" />
        <div v-if="shortcuts.length > 0" class="ui-date-field__choices">
          <Button v-for="choice in shortcuts" :key="choice.label" size="sm" :data-day="choice.day" @click="choose(choice.day)">{{ choice.label }}</Button>
        </div>
      </div>
    </Popover>
    <TypedProblem :id="id" :text="problem" :heard="heard && formatDay(heard, locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })" />
  </div>
</template>

<style scoped>
.ui-date-field { min-width: 0; }
/* The reading follows the text, where the eye is, and the button stands at the end. Without room for both
   the reading goes to a second line, out of sight. As high as the field with its border, for a finger. */
.ui-date-field__input { --_h: var(--ui-control-h); scroll-margin-block: var(--ui-space-12) var(--ui-space-8); }
.ui-date-field__input[data-size="sm"] { --_h: var(--ui-control-h-sm); }
.ui-date-field__input[data-size="lg"] { --_h: var(--ui-control-h-lg); }
.ui-date-field__input :deep(.ui-control__native) { min-width: min(6rem, calc(100% - var(--_h))); }
.ui-date-field__input :deep(.ui-input__affix) { flex: 0 1 auto; flex-flow: row-reverse wrap; align-content: flex-start; height: var(--_h); min-width: 0; margin-block: calc(-1 * var(--ui-border-width)); margin-inline-end: calc(-1 * var(--ui-border-width)); padding-inline: 0; overflow: hidden; }
/* Without the button, too, there is a first line for it to leave. */
.ui-date-field__input :deep(.ui-input__affix)::before { height: var(--_h); content: ""; }
.ui-date-field__input:has(.ui-date-field__open) :deep(.ui-input__affix) { min-width: var(--_h); }
/* The sign stands free in its button: no more room before it, which a narrow field needs for the year. */
.ui-date-field__input:has(.ui-date-field__open):not(:has(.ui-date-field__reading)) :deep(.ui-control__native) { padding-inline-end: 0; }
@supports (field-sizing: content) {
  .ui-date-field__input:has(.ui-date-field__reading) :deep(.ui-control__native) { flex: 0 1 auto; min-width: 1.5rem; field-sizing: content; }
  .ui-date-field__input:has(.ui-date-field__reading) :deep(.ui-input__affix) { flex: 1; }
}
.ui-date-field__reading { line-height: var(--_h); margin-inline-end: auto; padding-inline: var(--ui-space-1); font-size: var(--ui-text-sm); white-space: nowrap; }
.ui-date-field__open {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--_h);
  height: 100%;
  padding: 0;
  background: none;
  border: 0;
  border-radius: var(--ui-radius-control);
  color: var(--ui-muted);
}
.ui-date-field__open:disabled { color: var(--ui-disabled-ink); cursor: not-allowed; }
@media (hover: hover) {
  .ui-date-field__open:hover:not(:disabled) { color: var(--ui-ink); }
}
.ui-date-field__open:focus-visible { outline-offset: calc(var(--ui-border-width) * -2); }
.ui-date-field__panel { padding: var(--ui-space-3); }
/* One right edge: the days take the room that the choices need. */
.ui-date-field__calendar { min-width: 100%; }
.ui-date-field__choices { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); max-width: 20rem; margin-block-start: var(--ui-space-3); }
</style>
