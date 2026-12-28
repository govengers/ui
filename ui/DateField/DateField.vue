<script setup lang="ts">
// DateField: a day, typed as people write it ("28.12.", "2812", "next fri") or pressed in the calendar
// behind the button. Typing is the first way: it takes less time than finding a day among 42. The
// value is a text like '2026-12-28', see ui/dates.ts.
import { computed, nextTick, ref, useAttrs, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Calendar from '../Calendar/Calendar.vue'
import type { DayMark } from '../Calendar/calendar'
import { dayOf, dayShape, formatDay, plus, type Day, type Weekday } from '../dates'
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
  /** Why a day cannot be taken: "November is closed". */
  blocked?: ((day: Day) => string | undefined) | undefined
  /** What is special about a day, for the calendar. */
  marks?: ((day: Day) => DayMark | undefined) | undefined
  /** Days one press away under the calendar: "In 30 days". */
  choices?: readonly { label: string; day: Day }[] | undefined
  weekNumbers?: boolean | undefined
  firstDay?: Weekday | undefined
  /** `false`: no calendar, only typing. */
  calendar?: boolean | undefined
}>(), { modelValue: null, size: 'md', calendar: true })

const emit = defineEmits<{ 'update:modelValue': [day: Day | null] }>()

const { t, locale } = useI18n()
const attrs = useAttrs()
const now = useNow()
const today = computed(() => dayOf(now.value))
const control = useTemplateRef<InstanceType<typeof Input>>('control')
const popover = useTemplateRef<InstanceType<typeof Popover>>('popover')
const month = useTemplateRef<InstanceType<typeof Calendar>>('month')

function refuse(day: Day | undefined): string | undefined {
  if (day === undefined) return t('ui.dayUnknown', { example: formatDay(today.value, locale.value) })
  if (props.min && day < props.min) return `${t('ui.notBefore', { day: formatDay(props.min, locale.value) })}.`
  if (props.max && day > props.max) return `${t('ui.notAfter', { day: formatDay(props.max, locale.value) })}.`
  return props.blocked?.(day)
}
const { id, text, read, reading, problem, type, commit, put } = useTyped({
  value: () => props.modelValue || null,
  parse: (typed) => parseDay(typed, { locale: locale.value, today: today.value, min: props.min, max: props.max }),
  write: (day) => formatDay(day, locale.value),
  refuse,
  take: (day) => emit('update:modelValue', day),
  control,
})

const pattern = computed(() => {
  const [d, m, y] = t('ui.dateLetters').split(' ') as [string, string, string]
  const { order, separator } = dayShape(locale.value)
  return [...order].map((part) => (part === 'd' ? d.repeat(2) : part === 'm' ? m.repeat(2) : y.repeat(4))).join(separator)
})

function onKeydown(event: KeyboardEvent): void {
  if (event.isComposing) return
  if (event.key === 'Enter') return commit()
  if (event.key === 'ArrowDown' && event.altKey) {
    event.preventDefault()
    commit()
    return void open()
  }
  const by = { ArrowUp: { days: 1 }, ArrowDown: { days: -1 }, PageUp: { months: 1 }, PageDown: { months: -1 } }[event.key]
  if (!by || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || props.readonly || props.disabled) return
  event.preventDefault()
  // From an empty field to today first; over the days that cannot be taken, a year at most.
  let day = read.value === undefined ? today.value : plus(read.value, by)
  for (let count = 0; count < 366 && props.blocked?.(day) !== undefined; count++) day = plus(day, { days: Object.values(by)[0]! })
  if (refuse(day) === undefined) put(day)
}

const shortcuts = computed(() => (props.choices ?? []).filter(({ day }) => refuse(day) === undefined))
function choose(day: Day): void {
  put(day)
  popover.value?.close()
}
/** The calendar is made when somebody asks for it first: a table may hold a hundred of these fields. */
const made = ref(false)
async function open(): Promise<void> {
  made.value = true
  await nextTick()
  popover.value?.toggle()
}

defineExpose({
  focus: () => control.value?.focus(),
  /** Opens the calendar. */
  open,
})
</script>

<template>
  <div class="ui-date-field" :class="attrs['class']" :style="attrs['style'] as string | undefined">
    <Popover ref="popover" :label="t('ui.chooseDay')" @open="month?.focus()">
      <template #trigger="{ expanded }">
        <Input
          ref="control"
          autocomplete="off"
          v-bind="{ ...attrs, class: undefined, style: undefined }"
          class="ui-date-field__input"
          inputmode="decimal"
          spellcheck="false"
          :model-value="text"
          :name="name"
          :placeholder="placeholder ?? pattern"
          :disabled="disabled"
          :readonly="readonly"
          :size="size"
          @update:model-value="type"
          @keydown="onKeydown"
          @blur="commit"
        >
          <template #suffix>
            <button v-if="calendar" type="button" class="ui-date-field__open" v-bind="expanded" :aria-label="t('ui.openCalendar')" :disabled="disabled || readonly" @click="open"><Icon name="calendar" /></button>
            <span v-if="reading" class="ui-date-field__reading" aria-hidden="true">{{ formatDay(reading, locale, { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }) }}</span>
          </template>
        </Input>
      </template>
      <div v-if="made" class="ui-date-field__panel">
        <Calendar ref="month" :model-value="modelValue || null" :min="min" :max="max" :blocked="blocked" :marks="marks" :week-numbers="weekNumbers" :first-day="firstDay" @update:model-value="choose" />
        <div v-if="shortcuts.length > 0" class="ui-date-field__choices">
          <Button v-for="choice in shortcuts" :key="choice.label" size="sm" :data-day="choice.day" @click="choose(choice.day)">{{ choice.label }}</Button>
        </div>
      </div>
    </Popover>
    <TypedProblem :id="id" :text="problem" />
  </div>
</template>

<style scoped>
.ui-date-field { min-width: 0; }
/* The button first and the reading beside it, from the end: what was read goes to a second line, out
   of sight, where there is no room for both it and the text. As high as the field with its border, for a finger. */
.ui-date-field__input :deep(.ui-input__control) { min-width: 6rem; }
.ui-date-field__input :deep(.ui-input__affix) { flex: 0 1 auto; flex-flow: row-reverse wrap; align-content: flex-start; height: var(--_h); min-width: 0; margin-block: calc(-1 * var(--ui-border-width)); margin-inline-end: calc(-1 * var(--ui-border-width)); padding-inline: 0; overflow: hidden; }
.ui-date-field__input { --_h: var(--ui-control-h); }
.ui-date-field__input[data-size="sm"] { --_h: var(--ui-control-h-sm); }
.ui-date-field__input[data-size="lg"] { --_h: var(--ui-control-h-lg); }
.ui-date-field__reading { line-height: var(--_h); padding-inline: var(--ui-space-1); font-size: var(--ui-text-sm); white-space: nowrap; }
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
.ui-date-field__open:disabled { cursor: not-allowed; }
@media (hover: hover) {
  .ui-date-field__open:hover:not(:disabled) { color: var(--ui-ink); }
}
/* One ring: around the button while it has the focus, around the field while the text has it. */
.ui-date-field__open:focus-visible { outline-offset: calc(var(--ui-border-width) * -2); }
.ui-date-field__input:has(.ui-date-field__open:focus):focus-within { outline-color: transparent; border-color: var(--ui-border-strong); }
.ui-date-field__panel { padding: var(--ui-space-3); }
.ui-date-field__choices { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); margin-block-start: var(--ui-space-3); }
</style>
