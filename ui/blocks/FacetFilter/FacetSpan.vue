<script setup lang="ts">
// FacetSpan: a facet that is a time or an amount. Quick choices, and two fields for a span of one's own.
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import DateField from '../../DateField/DateField.vue'
import { dayOf, firstWeekday, type Day } from '../../dates'
import Field from '../../Field/Field.vue'
import { useNow } from '../../now'
import NumberField from '../../NumberField/NumberField.vue'
import OptionList from '../../OptionList/OptionList.vue'
import { useOptions } from '../../OptionList/options'
import { calendarRange, dayPresets, inOrder, labelOf, rangeToDays, relativeRange, sameRange, type CalendarKey, type TimeRange } from '../RangePicker/range'
import { numbersText, type FacetClause, type FacetDefinition, type NumberRange } from './facets'

const props = defineProps<{ facet: FacetDefinition; clause: FacetClause }>()
const emit = defineEmits<{ change: [clause: FacetClause] }>()
const { t, locale } = useI18n()
const now = useNow()

interface Choice { label: string; days?: TimeRange; numbers?: NumberRange; current: boolean }
const choices = computed<Choice[]>(() => {
  if (props.facet.type === 'number') {
    const { numbers } = props.clause
    return (props.facet.ranges ?? []).map((range) => ({ label: numbersText(range, t, locale.value, props.facet.format), numbers: range, current: numbers !== undefined && numbers.from === range.from && numbers.to === range.to }))
  }
  return (props.facet.presets ?? dayPresets).map((preset) => {
    const range = typeof preset !== 'string' ? preset.range : preset.startsWith('-') ? relativeRange(preset) : calendarRange(preset as CalendarKey, dayOf(now.value), firstWeekday(locale.value))
    return { label: typeof preset === 'string' ? labelOf(range, t, locale.value) : preset.label, days: range, current: props.clause.days !== undefined && sameRange(range, props.clause.days) }
  })
})
const begin = (text: string): string => text.charAt(0).toLocaleUpperCase(locale.value) + text.slice(1)
const put = (change: Pick<FacetClause, 'days' | 'numbers'>): void => emit('change', { key: props.facet.key, values: [], ...change })
const list = useOptions(reactive({ options: computed(() => choices.value.map(({ label }, value) => ({ value, label: begin(label) }))) }), {
  values: () => choices.value.flatMap(({ current }, value) => (current ? [value] : [])),
  standing: true,
  // The one that holds, pressed again, goes.
  take: ({ value }) => {
    const { current, days, numbers } = choices.value[Number(value)]!
    put(current ? {} : { ...(days ? { days } : {}), ...(numbers ? { numbers } : {}) })
  },
})
onMounted(() => list.show())

const days = computed(() => (props.clause.days ? rangeToDays(props.clause.days, now.value) : {}))
function putDays(change: { from?: Day | null; to?: Day | null }): void {
  const { from, to } = { from: days.value.from ?? null, to: days.value.to ?? null, ...change }
  put({ days: inOrder({ from: from ?? '', to: to ?? '' }) })
}
function putNumbers(change: NumberRange): void {
  const { from, to } = { ...props.clause.numbers, ...change }
  const turned = from !== undefined && to !== undefined && from > to
  put({ numbers: turned ? { from: to, to: from } : { from, to } })
}

const root = ref<HTMLElement | null>(null)
const rows = ref<InstanceType<typeof OptionList> | null>(null)
defineExpose({ focus: () => (choices.value.length > 0 ? rows.value?.focus() : root.value?.querySelector('input')?.focus()) })
</script>

<template>
  <div ref="root" class="ui-facet-span">
    <OptionList v-if="choices.length > 0" ref="rows" :list="list" :label="facet.label" keys="list" />
    <div class="ui-facet-span__fields" role="group" :aria-label="facet.label">
      <template v-if="facet.type === 'number'">
        <Field :label="t('ui.from')"><NumberField :model-value="clause.numbers?.from ?? null" name="from" :unit="facet.unit" :buttons="false" size="sm" block @change="putNumbers({ from: $event ?? undefined })" /></Field>
        <Field :label="t('ui.to')"><NumberField :model-value="clause.numbers?.to ?? null" name="to" :unit="facet.unit" :buttons="false" size="sm" block @change="putNumbers({ to: $event ?? undefined })" /></Field>
      </template>
      <template v-else>
        <Field :label="t('ui.from')"><DateField :model-value="days.from ?? null" name="from" size="sm" @update:model-value="putDays({ from: $event })" /></Field>
        <Field :label="t('ui.to')"><DateField :model-value="days.to ?? null" name="to" size="sm" @update:model-value="putDays({ to: $event })" /></Field>
      </template>
    </div>
  </div>
</template>

<style scoped>
.ui-facet-span { display: flex; flex: 1; flex-direction: column; min-height: 0; --ui-option-h: var(--ui-control-h-sm); font-size: var(--ui-text-sm); }
.ui-facet-span :deep(.ui-option-list) { flex: none; }
.ui-facet-span__fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--ui-space-3); padding: var(--ui-space-2) var(--ui-space-3) var(--ui-space-4); }
</style>
