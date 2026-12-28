<script setup lang="ts">
// FacetSpan: a facet that is a time or an amount. Quick choices, and two fields for a span of one's own.
import { computed, nextTick, onMounted, reactive, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import DateField from '../../DateField/DateField.vue'
import { dayOf, firstWeekday, type Day } from '../../dates'
import Field from '../../Field/Field.vue'
import { useNow } from '../../now'
import NumberField from '../../NumberField/NumberField.vue'
import OptionList from '../../OptionList/OptionList.vue'
import { useOptions } from '../../OptionList/options'
import { calendarRange, dayPresets, labelOf, rangeToDays, relativeRange, sameRange, type CalendarKey, type TimeRange } from '../RangePicker/range'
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
    typed.value = undefined
    put(current ? {} : { ...(days ? { days } : {}), ...(numbers ? { numbers } : {}) })
  },
})
onMounted(() => list.show())

const root = ref<HTMLElement | null>(null)
interface Ends<End> { from?: End | null | undefined; to?: End | null | undefined }
/** Two ends that stand the wrong way round, "from 6000 to 5000", while somebody is on the way to the second one: nothing is asked for until they leave. */
const typed = shallowRef<Ends<number | Day>>()
const days = computed<Ends<Day>>(() => (typed.value as Ends<Day> | undefined) ?? (props.clause.days ? rangeToDays(props.clause.days, now.value) : {}))
const numbers = computed<Ends<number>>(() => (typed.value as Ends<number> | undefined) ?? props.clause.numbers ?? {})
function ask({ from, to }: Ends<number | Day>): void {
  typed.value = undefined
  if (props.facet.type === 'number') put({ numbers: { from: from ?? undefined, to: to ?? undefined } as NumberRange })
  else put({ days: { from: (from as Day | null | undefined) ?? '', to: (to as Day | null | undefined) ?? '' } })
}
function set(change: Ends<number | Day>): void {
  // What is no amount and no day is said at its field. The list stays as it was: "abc" is not "any".
  const [end, value] = Object.entries(change)[0]!
  if (value === null && root.value?.querySelector<HTMLInputElement>(`input[name="${end}"]`)?.value.trim()) return
  const next = { ...(props.facet.type === 'number' ? numbers.value : days.value), ...change }
  if (next.from != null && next.to != null && next.from > next.to) typed.value = next
  else ask(next)
}
/** They have left both fields, or pressed Enter: then the ends change places. */
async function settle(event: FocusEvent | KeyboardEvent): Promise<void> {
  if (event instanceof FocusEvent && (event.currentTarget as Element).contains(event.relatedTarget as Node | null)) return
  await nextTick()
  if (typed.value) ask({ from: typed.value.to, to: typed.value.from })
}

const rows = ref<InstanceType<typeof OptionList> | null>(null)
defineExpose({ focus: () => (choices.value.length > 0 ? rows.value?.focus() : root.value?.querySelector('input')?.focus()) })
</script>

<template>
  <div ref="root" class="ui-facet-span">
    <OptionList v-if="choices.length > 0" ref="rows" :list="list" :label="facet.label" keys="list" />
    <div class="ui-facet-span__fields" role="group" :aria-label="facet.label" @focusout="settle" @keydown.enter="settle">
      <template v-if="facet.type === 'number'">
        <Field :label="t('ui.from')"><NumberField :model-value="numbers.from ?? null" name="from" :unit="facet.unit" :max-digits="facet.digits" :buttons="false" size="sm" block @change="set({ from: $event })" /></Field>
        <Field :label="t('ui.to')"><NumberField :model-value="numbers.to ?? null" name="to" :unit="facet.unit" :max-digits="facet.digits" :buttons="false" size="sm" block @change="set({ to: $event })" /></Field>
      </template>
      <template v-else>
        <Field :label="t('ui.from')"><DateField :model-value="days.from ?? null" name="from" size="sm" @update:model-value="set({ from: $event })" /></Field>
        <Field :label="t('ui.to')"><DateField :model-value="days.to ?? null" name="to" size="sm" @update:model-value="set({ to: $event })" /></Field>
      </template>
    </div>
  </div>
</template>

<style scoped>
.ui-facet-span { display: flex; flex: 1; flex-direction: column; min-height: 0; --ui-option-h: var(--ui-control-h-sm); font-size: var(--ui-text-sm); }
.ui-facet-span :deep(.ui-option-list) { flex: none; }
.ui-facet-span__fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--ui-space-3); padding: var(--ui-space-2) var(--ui-space-3) var(--ui-space-4); }
</style>
