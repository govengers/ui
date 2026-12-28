<script setup lang="ts">
// The times of a day on which it happens: one field for each, and one more on request.
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import { formatClock } from '../../dates'
import Field from '../../Field/Field.vue'
import Icon from '../../Icon/Icon.vue'
import TimeField from '../../TimeField/TimeField.vue'

const props = defineProps<{ modelValue: readonly string[]; disabled?: boolean | undefined }>()
const emit = defineEmits<{ 'update:modelValue': [times: string[]] }>()

const { t, locale } = useI18n()
const root = ref<HTMLElement | null>(null)
const most = 8
let made = 0
/** A field that is still empty belongs to the person, not yet to the rule. */
const rows = ref<{ id: number; time: string | null }[]>([])
const taken = (): string[] => [...new Set(rows.value.flatMap(({ time }) => (time ? [time] : [])))].sort()
/** A rule with times needs one. */
const none = computed(() => taken().length === 0)

watch(() => props.modelValue, (times) => {
  if (rows.value.length > 0 && taken().join() === [...times].sort().join()) return
  rows.value = (times.length > 0 ? [...times] : [null]).map((time) => ({ id: made++, time }))
}, { immediate: true })

const focus = (index: number): void => void nextTick(() => root.value?.querySelectorAll('input')[index]?.focus())
function put(id: number, time: string | null): void {
  rows.value = rows.value.map((row) => (row.id === id ? { id, time } : row))
  emit('update:modelValue', taken())
}
function add(): void {
  rows.value.push({ id: made++, time: null })
  focus(rows.value.length - 1)
}
function remove(index: number): void {
  rows.value.splice(index, 1)
  emit('update:modelValue', taken())
  focus(Math.max(0, index - 1))
}
</script>

<template>
  <div ref="root" class="ui-rule-times">
    <!-- A Field for each: what is wrong with one time stands under that one. -->
    <Field v-for="(row, index) in rows" :key="row.id" :label="t('ui.ruleTime', { n: index + 1 })" hide-label :warning="row.time !== null && rows.findIndex(({ time }) => time === row.time) < index ? t('ui.ruleSameTime') : undefined">
      <div class="ui-rule-times__row">
        <TimeField class="ui-rule-times__field" :model-value="row.time" :name="`time-${index + 1}`" :required="none" :disabled="disabled" @update:model-value="put(row.id, $event)" />
        <Button v-if="rows.length > 1" variant="ghost" :label="t('ui.ruleRemove', { what: row.time ? formatClock(row.time, locale) : t('ui.ruleTime', { n: index + 1 }) })" :disabled="disabled" @click="remove(index)"><template #icon><Icon name="x" /></template></Button>
      </div>
    </Field>
    <Button v-if="rows.length < most" variant="ghost" class="ui-rule-times__add" :disabled="disabled" @click="add"><template #icon><Icon name="plus" /></template>{{ t('ui.ruleAnotherTime') }}</Button>
  </div>
</template>

<style scoped>
.ui-rule-times { display: flex; flex-wrap: wrap; align-items: start; gap: var(--ui-space-2) var(--ui-space-6); }
.ui-rule-times__row { display: flex; gap: var(--ui-space-1); }
.ui-rule-times__field { width: 7rem; }
/* The plus is what is seen of the button: on a line of its own it begins where the fields begin. */
.ui-rule-times__add { margin-inline-start: calc(-0.4 * var(--ui-control-h)); }
</style>
