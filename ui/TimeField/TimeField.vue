<script setup lang="ts">
// TimeField: a time of the day, typed as people write it ("9", "930", "9.30", "9 pm"). The value is a
// text like '09:30', what `<input type="time">` has; written in the language of the page, which the
// browser's own field does not know.
import { computed, useAttrs, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { parseTime, twelveHours } from '../DateField/parse'
import { useTyped } from '../DateField/typed'
import TypedProblem from '../DateField/TypedProblem.vue'
import { formatClock } from '../dates'
import Input from '../Input/Input.vue'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  /** `HH:mm`, 24 hours. */
  modelValue?: string | null | undefined
  name?: string | undefined
  placeholder?: string | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  size?: 'sm' | 'md' | 'lg' | undefined
  /** Minutes an arrow key adds or takes. */
  step?: number | undefined
  /** The time a span begins that ends here: "5" after 08:15 is 17:00 where a clock has twelve hours. */
  after?: string | null | undefined
  /** Why a time cannot be taken: "We open at 9". */
  blocked?: ((time: string) => string | undefined) | undefined
}>(), { modelValue: null, size: 'md', step: 15 })

const emit = defineEmits<{ 'update:modelValue': [time: string | null] }>()

const { t, locale } = useI18n()
const attrs = useAttrs()
const control = useTemplateRef<InstanceType<typeof Input>>('control')
const { id, text, read, reading, heard, problem, type, commit, step, enter, on } = useTyped({
  value: () => props.modelValue || null,
  parse: (typed) => parseTime(typed, locale.value, props.after ?? undefined),
  write: (time) => formatClock(time, locale.value),
  refuse: (time) => (time === undefined ? t('ui.timeUnknown', { example: formatClock('09:30', locale.value) }) : props.blocked?.(time)),
  take: (time) => emit('update:modelValue', time),
  control,
})

function onKeydown(event: KeyboardEvent): void {
  if (event.isComposing) return
  if (event.key === 'Escape') return on.escape(event)
  if (event.key === 'Enter') return enter()
  const full = Number.isInteger(props.step) && props.step > 0 ? props.step : 15
  const by = { ArrowUp: full, ArrowDown: -full, PageUp: 60, PageDown: -60 }[event.key]
  if (by === undefined || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || props.readonly || props.disabled) return
  event.preventDefault()
  // An hour keeps the minutes, a step goes to the next full one, counted from midnight; round the clock, over what cannot
  // be taken. An empty field begins at nine.
  const [hours, minutes] = (read.value ?? '09:00').split(':').map(Number) as [number, number]
  const at = hours * 60 + minutes
  const size = Math.abs(by)
  const odd = event.key.startsWith('Page') ? at % size : 0
  const places = Math.ceil((1440 - odd) / size)
  const first = read.value === undefined ? Math.ceil(at / size) : by > 0 ? Math.floor(at / size) + 1 : Math.ceil((at - odd) / size) - 1
  step(() => Array.from({ length: places }, (_, index) => {
    const minute = ((((first + index * Math.sign(by)) % places) + places) % places) * size + odd
    return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
  }).find((time) => props.blocked?.(time) === undefined))
}

/** The number pad of a phone has no colon and no "pm": it is for a clock with 24 hours, where 2115 says it all. */
const digits = computed(() => !twelveHours(locale.value))

defineExpose({ focus: () => control.value?.focus() })
</script>

<template>
  <div class="ui-time-field" :class="attrs['class']" :style="attrs['style'] as string | undefined">
    <Input
      ref="control"
      autocomplete="off"
      v-bind="{ ...attrs, class: undefined, style: undefined }"
      :inputmode="digits ? 'decimal' : undefined"
      spellcheck="false"
      :model-value="text"
      :name="name"
      :placeholder="placeholder ?? /\p{Nd}+.\p{Nd}+/u.exec(formatClock('00:00', locale))?.[0].replace(/\p{Nd}/gu, '-')"
      :disabled="disabled"
      :readonly="readonly"
      :size="size"
      @update:model-value="type"
      @keydown="onKeydown"
      @focus="on.focus"
      @mousedown="on.mousedown"
      @blur="commit"
    >
      <template v-if="reading" #suffix><span class="ui-time-field__reading" aria-hidden="true">{{ formatClock(reading, locale) }}</span></template>
    </Input>
    <TypedProblem :id="id" :text="problem" :heard="heard && formatClock(heard, locale)" />
  </div>
</template>

<style scoped>
.ui-time-field { min-width: 0; }
/* The reading follows the text, where the eye is. */
@supports (field-sizing: content) {
  .ui-time-field:has(.ui-time-field__reading) :deep(.ui-control__native) { flex: 0 1 auto; min-width: 1.5rem; field-sizing: content; }
}
.ui-time-field__reading { font-size: var(--ui-text-sm); white-space: nowrap; }
</style>
