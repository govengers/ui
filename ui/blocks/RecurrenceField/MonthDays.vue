<script setup lang="ts">
// "On the 1st day", "on the last Friday": which days of a month, or of one month of the year, one row
// for each. Two lists that read as a sentence, so nobody looks for the 31st in a calendar.
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import { monthNames, weekdayNames, type Weekday } from '../../dates'
import Icon from '../../Icon/Icon.vue'
import Select from '../../Select/Select.vue'
import type { NthWeekday, RuleDay } from './recurrence'
import { ordinal } from './words'

const props = defineProps<{
  modelValue: readonly RuleDay[]
  /** Given for a year: 1 to 12, chosen in the same row. */
  month?: number | undefined
  disabled?: boolean | undefined
}>()
const emit = defineEmits<{ 'update:modelValue': [days: RuleDay[]]; 'update:month': [month: number] }>()

const { t, locale } = useI18n()
const root = ref<HTMLElement | null>(null)
const most = 4

/** 0 stands for a day of the month, 1 to 7 for a weekday; `last` for both. */
const rows = computed(() => props.modelValue.map((day) => typeof day === 'number' ? { nth: day === 31 ? 'last' : day, kind: 0 } : { nth: day.nth === -1 ? 'last' : day.nth, kind: day.weekday }))
const nths = (kind: number): { value: string | number; label: string }[] => [
  ...Array.from({ length: kind === 0 ? 30 : 4 }, (_, index) => ({ value: index + 1, label: ordinal(index + 1, locale.value) })),
  { value: 'last', label: t('ui.ruleLast') },
]
const kinds = computed(() => [{ value: 0, label: t('ui.ruleDayOption') }, ...weekdayNames(locale.value).map((label, index) => ({ value: index + 1, label }))])
const months = computed(() => monthNames(locale.value).map((label, index) => ({ value: index + 1, label })))

function put(index: number, change: { nth?: string | number | null; kind?: string | number | null }): void {
  const { nth, kind } = { ...rows.value[index]!, ...change }
  const last = nth === 'last'
  // The 15th has no counterpart among the Fridays: the first one is a beginning.
  const day: RuleDay = Number(kind) === 0 ? (last ? 31 : Number(nth)) : { nth: last ? -1 : (Number(nth) <= 4 ? Number(nth) : 1) as NthWeekday['nth'], weekday: Number(kind) as Weekday }
  emit('update:modelValue', props.modelValue.map((each, at) => (at === index ? day : each)))
}
function add(): void {
  emit('update:modelValue', [...props.modelValue, [1, 15, 31, 10].find((day) => !props.modelValue.includes(day)) ?? 1])
  void nextTick(() => [...root.value?.querySelectorAll<HTMLElement>('.ui-month-days__row') ?? []].at(-1)?.querySelector('select')?.focus())
}
function remove(index: number): void {
  emit('update:modelValue', props.modelValue.filter((_, at) => at !== index))
  void nextTick(() => root.value?.querySelectorAll<HTMLElement>('.ui-month-days__row')[Math.max(0, index - 1)]?.querySelector('select')?.focus())
}
</script>

<template>
  <div ref="root" class="ui-month-days">
    <div v-for="(row, index) in rows" :key="index" class="ui-month-days__row" :data-month="(month !== undefined && index === 0) || undefined">
      <Select :aria-label="t('ui.ruleWhich')" :name="`day-${index + 1}`" :model-value="row.nth" :options="nths(row.kind)" :disabled="disabled" @update:model-value="put(index, { nth: $event })" />
      <Select :aria-label="t('ui.ruleKind')" :name="`weekday-${index + 1}`" :model-value="row.kind" :options="kinds" :disabled="disabled" @update:model-value="put(index, { kind: $event })" />
      <Select v-if="month !== undefined && index === 0" :aria-label="t('ui.ruleInMonth')" name="month" :model-value="month" :options="months" :disabled="disabled" @update:model-value="emit('update:month', Number($event))" />
      <Button v-if="rows.length > 1" variant="ghost" :label="t('ui.ruleRemove', { what: [nths(row.kind).find(({ value }) => value === row.nth)?.label, kinds[row.kind]?.label].join(' ') })" :disabled="disabled" @click="remove(index)"><template #icon><Icon name="x" /></template></Button>
    </div>
    <Button v-if="month === undefined && rows.length < most" variant="ghost" class="ui-month-days__add" :disabled="disabled" @click="add"><template #icon><Icon name="plus" /></template>{{ t('ui.ruleAnotherDay') }}</Button>
  </div>
</template>

<style scoped>
.ui-month-days { display: flex; flex-wrap: wrap; gap: var(--ui-space-2) var(--ui-space-6); }
.ui-month-days__row { display: flex; gap: var(--ui-space-2); max-width: 100%; }
.ui-month-days__row > :deep(.ui-select) { flex: 0 1 auto; width: 8.5rem; min-width: 0; }
.ui-month-days__row > :deep(.ui-select:first-child) { flex: none; width: 7.5rem; }
/* Three lists: where they do not fit, the month has a line of its own. */
.ui-month-days__row[data-month] { flex-wrap: wrap; }
/* The plus is what is seen of the button: on a line of its own it begins where the lists begin. */
.ui-month-days__add { margin-inline-start: calc(-0.4 * var(--ui-control-h)); }
</style>
