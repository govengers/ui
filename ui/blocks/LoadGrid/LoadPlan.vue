<script setup lang="ts">
// LoadPlan: the way without a drag. Who and when, each with what is left there, and what both sides then have.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Dialog from '../../Dialog/Dialog.vue'
import Field from '../../Field/Field.vue'
import Icon from '../../Icon/Icon.vue'
import Select from '../../Select/Select.vue'
import { capacityOf, cellKey, placeOf, roomWith, samePlace, type Cell, type LoadItem, type LoadPeriod, type LoadPlace, type LoadRow } from './load'

const props = defineProps<{
  item: LoadItem | undefined
  rows: readonly LoadRow[]
  periods: readonly LoadPeriod[]
  cells: ReadonlyMap<string, Cell>
  /** What a row is called here: "Person". */
  heading: string
  tray: boolean
  say: (amount: number, unit?: boolean) => string
  refuse: (id: string, to: LoadPlace | null) => string | undefined
  /** Undefined when it went, else why not. */
  save: (id: string, to: LoadPlace | null) => Promise<string | undefined>
}>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()

const from = computed(() => (props.item ? placeOf(props.item) : null))
const row = ref('')
/** Why it was not saved: the dialog stays open with what was chosen. */
const failed = ref<string>()
const busy = ref(false)
const period = ref('')
/** Where it stood when that was last looked up. */
let stood = ['', '']
watch(() => props.item, (item, before) => {
  // Moved by somebody else while the dialog is open: what was chosen here stays, what was not touched yet follows.
  if (!item || (item.id === before?.id && (row.value !== stood[0] || period.value !== stood[1]))) return
  if (item.id !== before?.id) failed.value = undefined
  const place = placeOf(item)
  row.value = place?.row ?? ''
  period.value = place?.period ?? (props.periods.find((each) => each.now) ?? props.periods[0])?.key ?? ''
  stood = [row.value, period.value]
}, { immediate: true })

/** What that place would have with this thing in it: "1 d left", "fits exactly", "0.5 d over"; that it stands there already, or may not. */
function left(rowId: string, periodKey: string): string {
  const cell = props.cells.get(cellKey(rowId, periodKey))
  if (!cell || !props.item) return ''
  if (samePlace(cell, from.value)) return t('ui.loadHere')
  if (props.refuse(props.item.id, cell) !== undefined) return props.rows.find((each) => each.id === rowId)?.away?.[periodKey] ?? t('ui.loadBarred')
  if (cell.capacity === 0) return props.rows.find((each) => each.id === rowId)?.away?.[periodKey] ?? t('ui.loadFull')
  const room = roomWith(props.item, cell)
  return room === 0 ? t('ui.loadFits') : room > 0 ? t('ui.loadLeft', { n: props.say(room, true) }) : t('ui.amountOver', { n: props.say(-room, true) })
}
/** The system's own list, as on every phone, shows no hint: there it goes behind the name. */
const drawn = typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches && CSS.supports('appearance', 'base-select')
const option = (value: string, label: string, hint: string) => (drawn || hint === '' ? { value, label, hint } : { value, label: `${label}, ${hint}` })
const rowOptions = computed(() => props.rows.map((each) => ({ ...option(each.id, each.label, left(each.id, period.value)), ...(each.group === undefined ? {} : { group: each.group }) })))
const periodOptions = computed(() => props.periods.map((each) => option(each.key, each.label, row.value === '' ? each.note ?? '' : left(row.value, each.key))))
const spot = computed((): LoadPlace | undefined => (row.value !== '' && period.value !== '' ? { row: row.value, period: period.value } : undefined))
const same = computed(() => samePlace(spot.value, from.value))
const refused = computed(() => (props.item && spot.value && !same.value ? props.refuse(props.item.id, spot.value) : undefined))
/** Both sides after it, the one that gets it first; where it stands already, how that is. */
const then = computed(() => {
  if (!props.item || !spot.value) return []
  const { amount } = props.item
  const say = (place: LoadPlace, by: number) => {
    const who = props.rows.find((each) => each.id === place.row)
    if (!who) return []
    const load = Math.round(((props.cells.get(cellKey(place.row, place.period))?.was ?? 0) + by) * 1000) / 1000
    const limit = capacityOf(who, place.period)
    return [{ over: load > limit, text: t(same.value ? 'ui.loadIs' : 'ui.loadThen', { row: who.label, period: props.periods.find((each) => each.key === place.period)?.label ?? '', sum: t('ui.amountOf', { value: props.say(load), limit: props.say(limit, true) }) }) }]
  }
  return same.value ? say(spot.value, 0) : [...say(spot.value, amount), ...(from.value ? say(from.value, -amount) : [])]
})
const form = useTemplateRef<HTMLFormElement>('form')
async function put(to: LoadPlace | null): Promise<void> {
  const { item } = props
  if (!item || busy.value) return
  // The reason stands there already: the next thing to do is another choice.
  if (to !== null && refused.value !== undefined) return form.value?.querySelector<HTMLElement>('[name="row"]')?.focus()
  if (samePlace(to, from.value)) return emit('close')
  busy.value = true
  failed.value = undefined
  const reason = await props.save(item.id, to)
  busy.value = false
  if (props.item?.id !== item.id) return
  if (reason === undefined) emit('close')
  else failed.value = reason
}
</script>

<template>
  <Dialog :model-value="item !== undefined" size="sm" :busy="busy" :error="failed" :title="item ? t('ui.loadPlanOf', { name: item.label }) : ''" @update:model-value="$emit('close')">
    <form v-if="item" id="ui-load-plan" ref="form" class="ui-load-plan" novalidate @submit.prevent="spot && put(spot)">
      <p class="ui-load-plan__takes">{{ t('ui.loadTakes', { n: say(item.amount, true) }) }}</p>
      <Field :label="heading"><Select name="row" :disabled="busy" :model-value="row" :options="rowOptions" @update:model-value="row = String($event ?? '')" /></Field>
      <Field :label="t('ui.loadWhen')"><Select name="period" :disabled="busy" :model-value="period" :options="periodOptions" @update:model-value="period = String($event ?? '')" /></Field>
      <div class="ui-load-plan__then" role="status">
        <p v-if="refused !== undefined" data-problem><Icon name="ban" size="sm" />{{ refused }}</p>
        <template v-else><p v-for="each in then" :key="each.text" :data-problem="each.over || undefined"><Icon v-if="each.over" name="triangle-exclamation-point" size="sm" />{{ each.text }}</p></template>
      </div>
      <Button v-if="tray && from" class="ui-load-plan__out" size="sm" variant="ghost" :disabled="busy" @click="put(null)">{{ t('ui.loadTakeOut') }}</Button>
    </form>
    <template #actions>
      <!-- What is on its way is not cancelled by closing this. -->
      <Button :disabled="busy" @click="$emit('close')">{{ t('ui.cancel') }}</Button>
      <Button variant="primary" type="submit" form="ui-load-plan" :disabled="!spot" :loading="busy">{{ t('ui.loadPlan') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.ui-load-plan { display: grid; gap: var(--ui-space-4); }
/* Under the title, as a part of it. */
.ui-load-plan__takes { margin-block-start: calc(-1 * var(--ui-space-2)); color: var(--ui-ink-2); }
.ui-load-plan__then { min-block-size: 2lh; color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.ui-load-plan__then > [data-problem] { display: flex; gap: var(--ui-space-2); color: var(--ui-danger); }
.ui-load-plan__then :deep(svg) { flex: none; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); }
.ui-load-plan__out { justify-self: start; margin-inline-start: calc(-1 * (var(--ui-space-3) + var(--ui-border-width))); }
</style>
