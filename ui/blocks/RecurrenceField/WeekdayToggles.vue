<script setup lang="ts">
// Monday to Sunday beside each other, any number of them on: checkboxes, drawn as the segments of
// SegmentedControl are. The week begins where the reader's does.
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { firstWeekday, weekdayNames, type Weekday } from '../../dates'

const props = defineProps<{
  /** 1 is Monday. */
  modelValue: readonly number[]
  firstDay?: Weekday | undefined
  name?: string | undefined
  disabled?: boolean | undefined
}>()
const emit = defineEmits<{ 'update:modelValue': [days: number[]] }>()

const { t, locale } = useI18n()
const root = ref<HTMLElement | null>(null)
const days = computed(() => {
  const first = props.firstDay ?? firstWeekday(locale.value)
  const [long, short] = [weekdayNames(locale.value, 'long', first), weekdayNames(locale.value, 'short', first)]
  return long.map((label, index) => ({ value: ((first - 1 + index) % 7) + 1, label, short: short[index]!.replace('.', '') }))
})

function toggle(value: number, on: boolean): void {
  emit('update:modelValue', [...props.modelValue.filter((day) => day !== value), ...(on ? [value] : [])].sort())
}
// A form with no day at all is not sent; the Field around it says why.
// It is the first day that carries it, and another day is the first one in another language.
const tell = (): void => root.value?.querySelectorAll('input').forEach((input, index) => input.setCustomValidity(index === 0 && props.modelValue.length === 0 ? t('ui.ruleNoDay') : ''))
onMounted(tell)
watch([() => props.modelValue.length, days], tell, { flush: 'post' })
</script>

<template>
  <div ref="root" class="ui-weekdays">
    <label v-for="day in days" :key="day.value" class="ui-weekdays__day">
      <input type="checkbox" class="ui-weekdays__input" :name="name" :value="day.value" :checked="modelValue.includes(day.value)" :disabled="disabled" :aria-label="day.label" @change="toggle(day.value, ($event.target as HTMLInputElement).checked)">
      <span aria-hidden="true">{{ day.short }}</span>
    </label>
  </div>
</template>

<style scoped>
/* Seven beside each other; with large letters on a phone they take a second line. */
.ui-weekdays { display: grid; grid-template-columns: repeat(auto-fit, minmax(2rem, 1fr)); gap: var(--ui-space-1); }
/* A small phone: seven targets for a finger with half the room between them, and on the smallest four and three. */
@media (pointer: coarse) and (max-width: 24rem) {
  .ui-weekdays { gap: calc(var(--ui-space-1) / 2); }
}
@media (pointer: coarse) and (max-width: 21.99rem) {
  .ui-weekdays { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--ui-space-1); }
}
.ui-weekdays__day {
  position: relative;
  display: grid;
  place-items: center;
  height: var(--ui-control-h);
  background: var(--ui-surface);
  border: var(--ui-border-width) solid var(--ui-border-strong);
  border-radius: var(--ui-radius-control);
  color: var(--ui-ink-2);
  font-size: var(--ui-text-sm);
  font-weight: var(--ui-weight-medium);
  cursor: pointer;
}
.ui-weekdays__input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: inherit; }
.ui-weekdays__day:has(:checked) { background: var(--ui-current); border-color: var(--ui-current-line); color: var(--ui-on-current); font-weight: var(--ui-weight-semibold); }
.ui-weekdays__day:has(:focus-visible) { z-index: 1; outline: 2px solid var(--ui-focus); outline-offset: 1px; }
.ui-weekdays__day:has(:disabled) { opacity: var(--ui-disabled-opacity); cursor: not-allowed; }
@media (hover: hover) {
  .ui-weekdays__day:hover:not(:has(:checked, :disabled)) { background: var(--ui-surface-2); color: var(--ui-ink); }
}
@media (forced-colors: active) {
  .ui-weekdays__day:has(:checked) { background: Highlight; color: HighlightText; forced-color-adjust: none; }
}
</style>
