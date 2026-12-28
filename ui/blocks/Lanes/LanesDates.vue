<script setup lang="ts">
// LanesDates: the way without a drag. When it begins and when it ends, the row where it may change, and
// under them, before anything is saved, what follows from it.
import { computed, inject, ref, watch } from 'vue'
import Button from '../../Button/Button.vue'
import DateField from '../../DateField/DateField.vue'
import Dialog from '../../Dialog/Dialog.vue'
import Field from '../../Field/Field.vue'
import Icon from '../../Icon/Icon.vue'
import Select from '../../Select/Select.vue'
import TimeField from '../../TimeField/TimeField.vue'
import { lanesKey } from './context'
import type { Shown } from './lanes'
import { startingAt } from './rules'
import { clockText, dayText, momentOf } from './time'

const props = defineProps<{ item: Shown | undefined; rows: readonly { value: string; label: string }[]; refuse?: ((id: string, spot: { row: string; start: number; end: number }) => string | undefined) | undefined }>()
const emit = defineEmits<{ close: []; move: [id: string, spot: { row: string; start: number; end: number }] }>()
const lanes = inject(lanesKey)!
const { calendar, moving, words } = lanes
const { t } = words

/** A day, and with times also the time of it. */
interface When { day: string | null; time: string | null }
const start = ref<When>({ day: null, time: null })
const end = ref<When>({ day: null, time: null })
const row = ref('')
const timed = computed(() => props.item !== undefined && !props.item.days)
const onlyEnd = computed(() => moving.grips(props.item) === 'end')
const fixedLength = computed(() => !!props.item && !props.item.mark && !moving.resizable(props.item))
/** The last day belongs to it, so an end of whole days is the midnight after it. */
const whenOf = (moment: number, asEnd: boolean): When => (timed.value ? { day: dayText(moment), time: clockText(moment) } : { day: dayText(asEnd ? moment - 1 : moment), time: null })
function momentFrom({ day, time }: When, asEnd: boolean): number {
  if (day === null || (timed.value && time === null)) return Number.NaN
  return momentOf(timed.value ? `${day}T${time}` : day, asEnd)
}
watch(() => props.item, (item) => {
  if (!item) return
  start.value = whenOf(item.start, item.mark)
  end.value = whenOf(item.end, true)
  row.value = item.row
}, { immediate: true })
/** Another start takes the end along: the length stays, until the end itself is changed. */
function begin(change: Partial<When>): void {
  const before = last
  start.value = { ...start.value, ...change }
  const moment = momentFrom(start.value, false)
  if (!props.item || props.item.mark || !before || Number.isNaN(moment)) return
  end.value = whenOf(startingAt({ ...props.item, ...before }, moment, calendar.value).end, true)
}
const spot = computed(() => {
  if (!props.item) return undefined
  const given = momentFrom(start.value, props.item.mark)
  // A Saturday becomes the Monday after it.
  const from = props.item.days && !props.item.mark && !Number.isNaN(given) ? calendar.value.worked(given) : given
  const to = props.item.mark ? from : momentFrom(end.value, true)
  return Number.isNaN(from) || Number.isNaN(to) || (!props.item.mark && to <= from) ? undefined : { row: row.value, start: from, end: to }
})
/** What stood there last: a field that is being typed in is empty for a moment. */
let last: { start: number; end: number } | undefined
watch(spot, (now) => { if (now) last = now }, { immediate: true, flush: 'sync' })
const backwards = computed(() => momentFrom(end.value, true) <= momentFrom(start.value, false))
const follows = computed(() => (props.item && spot.value ? moving.consequence(props.item.id, spot.value, false) : undefined))
const refused = computed(() => (props.item && spot.value ? props.refuse?.(props.item.id, spot.value) : undefined))
const length = computed(() => (props.item && spot.value ? words.length({ ...props.item, ...spot.value }) : ''))
const conflicts = computed(() => (follows.value ? moving.added(follows.value.conflicts) : []))
function save(): void {
  if (!props.item || !spot.value || refused.value !== undefined) return
  emit('move', props.item.id, spot.value)
  emit('close')
}
</script>

<template>
  <Dialog :model-value="item !== undefined" size="sm" :title="item ? t('ui.lanesDatesOf', { name: item.item.label }) : ''" @update:model-value="$emit('close')">
    <form v-if="item" id="ui-lanes-dates" class="ui-lanes-dates" novalidate @submit.prevent="save">
      <Field v-if="rows.length > 1" :label="t('ui.lanesRow')"><Select :model-value="row" name="row" :options="[...rows]" @update:model-value="row = String($event)" /></Field>
      <div class="ui-lanes-dates__when" :data-timed="timed || undefined">
        <Field :label="item.mark ? t('ui.lanesWhen') : t('ui.lanesStart')"><DateField :model-value="start.day" name="start" :disabled="onlyEnd" @update:model-value="begin({ day: $event })" /></Field>
        <Field v-if="timed" :label="t('ui.lanesAt')"><TimeField :model-value="start.time" name="start-time" :disabled="onlyEnd" @update:model-value="begin({ time: $event })" /></Field>
      </div>
      <div v-if="!item.mark" class="ui-lanes-dates__when" :data-timed="timed || undefined">
        <Field :label="t('ui.lanesEnd')" :error="backwards ? t('ui.lanesBackwards') : undefined"><DateField :model-value="end.day" name="end" :disabled="fixedLength" @update:model-value="end = { ...end, day: $event }" /></Field>
        <Field v-if="timed" :label="t('ui.lanesAt')"><TimeField :model-value="end.time" name="end-time" :disabled="fixedLength" @update:model-value="end = { ...end, time: $event }" /></Field>
      </div>
      <div class="ui-lanes-dates__follows" role="status">
        <p v-if="refused !== undefined" data-problem><Icon name="ban" size="sm" />{{ refused }}</p>
        <template v-else-if="follows">
          <p v-if="length">{{ length }}</p>
          <p v-if="follows.pushed.length > 0">{{ t('ui.lanesMovesToo', { names: words.list(follows.pushed.map(({ id }) => lanes.nameOf(id, item!.id))), n: follows.pushed.length }, follows.pushed.length) }}</p>
          <p v-for="conflict in conflicts" :key="conflict.id + conflict.after" data-problem><Icon name="triangle-exclamation-point" size="sm" />{{ words.conflict(conflict, lanes.nameOf) }}</p>
        </template>
      </div>
    </form>
    <template #actions>
      <Button @click="$emit('close')">{{ t('ui.cancel') }}</Button>
      <Button variant="primary" type="submit" form="ui-lanes-dates">{{ t('ui.lanesMove') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.ui-lanes-dates { display: grid; gap: var(--ui-space-4); }
.ui-lanes-dates__when { display: grid; gap: var(--ui-space-3); }
.ui-lanes-dates__when[data-timed] { grid-template-columns: minmax(0, 1fr) 7rem; }
.ui-lanes-dates__follows { min-block-size: 3lh; color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.ui-lanes-dates__follows > [data-problem] { display: flex; gap: var(--ui-space-2); color: var(--ui-danger); }
.ui-lanes-dates__follows :deep(svg) { flex: none; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); }
</style>
