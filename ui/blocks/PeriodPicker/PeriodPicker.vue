<script setup lang="ts">
// PeriodPicker: which month, quarter or year of the books. A button that says it, an arrow on each side,
// a panel with the year. The value is a text of period.ts; a closed period says so with a lock.
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import Popover from '../../Popover/Popover.vue'
import { comparedPeriod, daysOf, kindOf, labelOf, longestLabel, shiftPeriod, wordsOf, type Comparison, type Period, type PeriodKind, type PeriodMark } from './period'
import PeriodPanel from './PeriodPanel.vue'

const props = withDefaults(defineProps<{
  /** `2026-11`, `2026-Q4` or `2026`. */
  modelValue: Period
  /** What can be chosen: a tax return has months, a report all three. */
  kinds?: readonly PeriodKind[] | undefined
  /** What is to be known about a period: filed, still open, due on Thursday. */
  marks?: ((period: Period) => PeriodMark | undefined) | undefined
  /** The first and the last period there is; also a year, `2024`. */
  min?: Period | undefined
  max?: Period | undefined
  /** What the period is compared with; offered as soon as it is not undefined. */
  comparison?: Comparison | undefined
  /** The month a year of the books begins in, 1 to 12. */
  yearStarts?: number | undefined
  /** What the period is of, for the name of the button: "Period of the return". */
  label?: string | undefined
}>(), { kinds: () => ['month', 'quarter', 'year'], yearStarts: 1 })
const emit = defineEmits<{ 'update:modelValue': [period: Period]; 'update:comparison': [comparison: Comparison] }>()

const { t, locale } = useI18n()
const popover = ref<InstanceType<typeof Popover> | null>(null)
const panel = ref<InstanceType<typeof PeriodPanel> | null>(null)
/** The panel is made when somebody opens it first. */
const made = ref(false)

const names = computed(() => ({ starts: props.yearStarts }))
const text = computed(() => labelOf(props.modelValue, t, locale.value, names.value))
const mark = computed(() => props.marks?.(props.modelValue))
const versus = computed(() => {
  const period = props.comparison && comparedPeriod(props.modelValue, props.comparison, { min: props.min, starts: props.yearStarts })
  return period && { period, text: labelOf(period, t, locale.value, { ...names.value, short: true }) }
})
/** The longest pair of names a neighbour can have: the button is as wide, at its end, and the arrow stays under the pointer. */
const room = computed(() => [
  longestLabel(props.modelValue, t, locale.value, names.value),
  versus.value && t('ui.versus', { range: longestLabel(versus.value.period, t, locale.value, { ...names.value, short: true }) }),
].filter(Boolean).join('  '))
/** What was asked for and cannot be for this period is not left out in silence; with the next one it is back. */
const missing = computed(() => {
  const period = props.comparison && !versus.value && comparedPeriod(props.modelValue, props.comparison)
  return period ? t('ui.compareMissing', { period: labelOf(period, t, locale.value, { ...names.value, short: true }), first: labelOf(props.min!, t, locale.value, names.value) }) : undefined
})
const said = computed(() => [text.value, ...wordsOf(mark.value, t), versus.value ? t('ui.comparedWith', { range: versus.value.text }) : missing.value].filter(Boolean).join(', '))
const name = computed(() => props.label ?? t('ui.period'))

// ---- one period on or back ----
const inside = (period: Period): boolean => {
  const { from, to } = daysOf(period, props.yearStarts)
  return !(props.min && to < daysOf(props.min, props.yearStarts).from) && !(props.max && from > daysOf(props.max, props.yearStarts).to)
}
const beside = computed(() => ([-1, 1] as const).map((by) => {
  const period = shiftPeriod(props.modelValue, by)
  return inside(period) ? period : undefined
}))
const arrows = computed(() => ({ month: ['ui.previousMonth', 'ui.nextMonth'], quarter: ['ui.previousQuarter', 'ui.nextQuarter'], year: ['ui.previousYear', 'ui.nextYear'] })[kindOf(props.modelValue)] as [string, string])
/** The side the new name comes from. */
const turn = ref<'next' | 'back'>()
/** A step is told to those who do not see the button; it keeps the focus on its arrow. */
const told = ref('')

function step(by: -1 | 1): void {
  const period = beside.value[by === -1 ? 0 : 1]
  if (!period) return
  turn.value = by > 0 ? 'next' : 'back'
  emit('update:modelValue', period)
  void nextTick(() => (told.value = said.value))
}
/** A press on its button closes it as well; `open()` of the page only opens it. */
async function open(by: 'open' | 'toggle' = 'open'): Promise<void> {
  made.value = true
  await nextTick()
  popover.value?.[by]()
}
function choose(period: Period): void {
  turn.value = undefined
  if (period !== props.modelValue) emit('update:modelValue', period)
  popover.value?.close()
}

defineExpose({
  /** One period back (-1) or on (1), as far as `min` and `max` allow: for the page's own keys. */
  step,
  open: () => open(),
})
</script>

<template>
  <div class="ui-period-picker" role="group" :aria-label="name">
    <Button variant="ghost" :label="t(arrows[0])" :disabled="!beside[0]" @click="step(-1)"><template #icon><Icon name="chevron-left" /></template></Button>
    <Popover ref="popover" :label="name" whole @open="panel?.focus()">
      <template #trigger="{ expanded }">
        <Button v-bind="expanded" class="ui-period-picker__trigger" :aria-label="`${name}: ${said}`" @click="open('toggle')">
          <template #icon><Icon v-if="mark?.closed" name="lock" /><Icon v-else name="calendar" class="ui-period-picker__sign" /></template>
          <span class="ui-period-picker__text">
            <span class="ui-period-picker__names" :data-longest="room">
              <span class="ui-period-picker__pair"><span :key="modelValue" class="ui-period-picker__name ui-turn" :data-turn="turn">{{ text }}</span><span v-if="versus" class="ui-period-picker__versus">{{ t('ui.versus', { range: versus.text }) }}</span></span>
            </span>
            <Icon name="chevron-down" size="sm" />
          </span>
        </Button>
      </template>
      <PeriodPanel
        v-if="made"
        ref="panel"
        :model-value="modelValue"
        :comparison="comparison"
        :kinds="kinds"
        :marks="marks"
        :min="min"
        :max="max"
        :starts="yearStarts"
        :missing="missing"
        @choose="choose"
        @update:comparison="emit('update:comparison', $event)"
      />
    </Popover>
    <Button variant="ghost" :label="t(arrows[1])" :disabled="!beside[1]" @click="step(1)"><template #icon><Icon name="chevron-right" /></template></Button>
    <span class="ui-visually-hidden" role="status">{{ told }}</span>
  </div>
</template>

<style scoped>
.ui-period-picker { display: inline-flex; align-items: center; gap: var(--ui-space-1); min-width: 0; max-width: 100%; }
.ui-period-picker__trigger { flex-shrink: 1; min-width: 0; max-width: 100%; scroll-margin-block: var(--ui-space-4); }
.ui-period-picker__trigger :deep(.ui-button__label) { min-width: 0; }
.ui-period-picker__text { display: flex; align-items: center; gap: var(--ui-space-2); line-height: var(--ui-leading-tight); }
.ui-period-picker__text > * { flex: none; }
/* As wide as the longest month, so the arrow stays under the pointer from May to September. */
.ui-period-picker__text > .ui-period-picker__names { display: grid; flex: 0 1 auto; grid-template-columns: minmax(0, auto); min-width: 0; overflow-x: clip; }
.ui-period-picker__names::after { height: 0; visibility: hidden; content: attr(data-longest); white-space: pre; }
/* Without room the comparison goes to a line of its own; what is still too long is cut. */
.ui-period-picker__pair { display: flex; flex-wrap: wrap; column-gap: var(--ui-space-2); min-width: 0; }
.ui-period-picker__pair > * { max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.ui-period-picker__versus { color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
/* The sign gives its place to the name on the smallest phones, and where the letters are twice as big; a button after it still
   finds room in the row. */
@media (max-width: 22rem) {
  .ui-period-picker { gap: 0; }
  .ui-period-picker .ui-period-picker__trigger { padding-inline: var(--ui-space-2); }
  .ui-period-picker__sign { display: none; }
}
/* A phone with large letters: the name has a line of its own, the arrows stand under it. */
@media (max-width: 18rem) {
  .ui-period-picker { flex-wrap: wrap; }
  .ui-period-picker__trigger { flex: 1 0 100%; order: -1; }
}
/* On paper it is the name of the period. */
@media print {
  .ui-period-picker > :deep(.ui-button), .ui-period-picker__text > :deep(.ui-icon) { display: none; }
  .ui-period-picker .ui-period-picker__trigger { padding: 0; border-color: transparent; background: none; box-shadow: none; }
}
</style>
