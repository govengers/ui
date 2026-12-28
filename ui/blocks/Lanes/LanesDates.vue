<script setup lang="ts">
// LanesDates: the way without a drag. When it begins and when it ends, the row where it may change, what it
// waits for, and under them, before anything is saved, what follows from it.
import { computed, inject, nextTick, ref, watch } from 'vue'
import Button from '../../Button/Button.vue'
import DateField from '../../DateField/DateField.vue'
import Dialog from '../../Dialog/Dialog.vue'
import Field from '../../Field/Field.vue'
import Icon from '../../Icon/Icon.vue'
import Select from '../../Select/Select.vue'
import TimeField from '../../TimeField/TimeField.vue'
import TokenField from '../../TokenField/TokenField.vue'
import { lanesKey } from './context'
import type { Shown } from './lanes'
import { conflictOf, startingAt } from './rules'
import { clockText, dayText, momentOf } from './time'

const props = defineProps<{ item: Shown | undefined; rows: readonly { value: string; label: string }[]; /** What a row is called: "Door". */ heading?: string | undefined; items: ReadonlyMap<string, Shown>; refuse?: ((id: string, spot: { row: string; start: number; end: number }) => string | undefined) | undefined }>()
const emit = defineEmits<{ close: []; move: [id: string, spot: { row: string; start: number; end: number }] }>()
const lanes = inject(lanesKey)!
const { calendar, moving, ties, words } = lanes
const { t } = words

/** A day, and with times also the time of it. */
interface When { day: string | null; time: string | null }
const start = ref<When>({ day: null, time: null })
const end = ref<When>({ day: null, time: null })
const row = ref('')
const timed = computed(() => props.item !== undefined && !props.item.days)
const stays = computed(() => moving.grips(props.item) === 'none')
const onlyEnd = computed(() => moving.grips(props.item) !== 'all')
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
  after.value = known(item)
}, { immediate: true })

// ---- What it waits for ----

const after = ref<(string | number)[]>([])
/** An id that is nowhere on the page cannot be shown, and is left as it is. */
const known = (item: Shown): string[] => item.after.filter((id) => props.items.has(id))
/** Everything it may wait for; what waits for it itself would close a circle. */
const others = computed(() => (!props.item || !ties.can() ? [] : [...props.items.values()].filter((other) => props.item!.after.includes(other.id) || ties.refuse(props.item!.id, other.id) === undefined)
  .map((other) => ({ value: other.id, label: other.item.label, hint: words.dates(other) }))))
const links = computed(() => {
  if (!props.item || !ties.can()) return []
  const before = known(props.item)
  return [...after.value.map(String).filter((id) => !before.includes(id)).map((id) => ({ after: id, cut: false })), ...before.filter((id) => !after.value.includes(id)).map((id) => ({ after: id, cut: true }))]
})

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
const conflicts = computed(() => {
  if (!props.item || !spot.value) return []
  const cut = new Set(links.value.filter((each) => each.cut).map((each) => each.after))
  const tied = links.value.filter((each) => !each.cut).map((each) => conflictOf({ ...props.item!, ...spot.value }, props.items.get(each.after)!, calendar.value)).filter((each) => each !== undefined)
  return [...(follows.value ? moving.added(follows.value.conflicts) : []).filter((each) => each.id !== props.item!.id || !cut.has(each.after)), ...tied]
})
const spare = computed(() => (props.item && spot.value?.start === props.item.start && spot.value.end === props.item.end ? lanes.spareText(props.item.id) : ''))
const moves = computed(() => props.item && spot.value && (spot.value.row !== props.item.row || spot.value.start !== props.item.start || spot.value.end !== props.item.end))
async function save(): Promise<void> {
  const { item } = props
  const to = spot.value
  if (!item || !to || refused.value !== undefined) return
  const [moved, tied] = [moves.value, links.value.map((each) => ties.tie(item.id, each.after, each.cut))]
  emit('close')
  if (!moved) return
  // What gives way is counted with the links as they are then.
  if (tied.length > 0) await Promise.allSettled(tied)
  await nextTick()
  emit('move', item.id, to)
}
</script>

<template>
  <Dialog :model-value="item !== undefined" size="sm" :title="item ? t(stays ? 'ui.lanesLinksOf' : 'ui.lanesDatesOf', { name: item.item.label }) : ''" @update:model-value="$emit('close')">
    <form v-if="item" id="ui-lanes-dates" class="ui-lanes-dates" novalidate @submit.prevent="save">
      <Field v-if="rows.length > 1" :label="heading ?? t('ui.lanesRow')"><Select :model-value="row" name="row" :options="[...rows]" @update:model-value="row = String($event)" /></Field>
      <div v-if="!stays" class="ui-lanes-dates__when" :data-timed="timed || undefined">
        <Field :label="item.mark ? t('ui.lanesWhen') : t('ui.lanesStart')"><DateField :model-value="start.day" name="start" :disabled="onlyEnd" @update:model-value="begin({ day: $event })" /></Field>
        <Field v-if="timed" :label="t('ui.lanesAt')"><TimeField :model-value="start.time" name="start-time" :disabled="onlyEnd" @update:model-value="begin({ time: $event })" /></Field>
      </div>
      <div v-if="!stays && !item.mark" class="ui-lanes-dates__when" :data-timed="timed || undefined">
        <Field :label="t('ui.lanesEnd')" :error="backwards ? t('ui.lanesBackwards') : undefined"><DateField :model-value="end.day" name="end" :disabled="fixedLength" @update:model-value="end = { ...end, day: $event }" /></Field>
        <Field v-if="timed" :label="t('ui.lanesAt')"><TimeField :model-value="end.time" name="end-time" :disabled="fixedLength" @update:model-value="end = { ...end, time: $event }" /></Field>
      </div>
      <Field v-if="ties.can()" :label="t('ui.lanesStartsAfter')"><TokenField v-model="after" name="after" :options="others" /></Field>
      <div class="ui-lanes-dates__follows" role="status">
        <p v-if="refused !== undefined" data-problem><Icon name="ban" size="sm" />{{ refused }}</p>
        <template v-else-if="follows">
          <p v-if="length && !stays">{{ length }}</p>
          <p v-if="follows.pushed.length > 0">{{ words.follows(follows.pushed, lanes, item.id) }}</p>
          <p v-for="conflict in conflicts" :key="conflict.id + conflict.after" data-problem><Icon name="triangle-exclamation-point" size="sm" />{{ words.conflict(conflict, lanes.nameOf) }}</p>
          <p v-if="spare && conflicts.length === 0">{{ spare }}</p>
        </template>
      </div>
    </form>
    <template #actions>
      <Button @click="$emit('close')">{{ t('ui.cancel') }}</Button>
      <Button variant="primary" type="submit" form="ui-lanes-dates">{{ t(ties.can() ? 'ui.save' : 'ui.lanesMove') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.ui-lanes-dates { display: grid; gap: var(--ui-space-4); }
.ui-lanes-dates__when { display: grid; gap: var(--ui-space-3); }
.ui-lanes-dates__when[data-timed] { grid-template-columns: minmax(0, 1fr) 7rem; }
.ui-lanes-dates__follows { min-block-size: 2lh; color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.ui-lanes-dates__follows > [data-problem] { display: flex; gap: var(--ui-space-2); color: var(--ui-danger); }
.ui-lanes-dates__follows :deep(svg) { flex: none; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); }
</style>
