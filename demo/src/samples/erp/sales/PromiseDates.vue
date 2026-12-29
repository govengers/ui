<script setup lang="ts">
// New dates for the orders that stay late: each starts at the day the plan can hold, and can be put
// further out. An order that leaves with two trucks has a date for each, and only the late one is asked
// for. The dialog asks only for what is missing, everything can be taken back.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import DateField from '../../../../../ui/DateField/DateField.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import { dayOf, weekdayOf, type Day } from '../../../../../ui/dates'
import { useSubmit } from '../../../../../ui/submit'
import { useCommands } from '../commands'
import type { Truck } from '../world/rows'
import { useWords } from '../words'

const open = defineModel<boolean>({ required: true })
const props = defineProps<{ orders: readonly { id: string; customer: string; /** `ships` is the day the plan can hold. */ trucks: readonly Truck[] }[] }>()
const emit = defineEmits<{ done: [] }>()
const { t } = useI18n()
const words = useWords()
const send = useCommands()

interface Late extends Truck { id: string; customer: string; date: Day | null; /** The other truck of the same order keeps its day. */ part: boolean }
const rows = ref<Late[]>([])
const weekend = (day: Day): string | undefined => (weekdayOf(day) > 5 ? t('erp.promise.weekend') : undefined)
/** The day the plan can hold: what stands in the field until somebody writes another one. */
const holds = ({ ships }: Truck): Day => dayOf(new Date(ships))
const count = computed(() => rows.value.length)
/** Each late delivery with the day the plan can hold now; a later one that somebody has chosen already stays. */
function fill(): void {
  const chosen = new Map(rows.value.filter((row) => row.date !== holds(row)).map((row) => [`${row.id} ${row.promised}`, row.date]))
  rows.value = props.orders.flatMap(({ id, customer, trucks }) => trucks.filter(({ late }) => late > 0).map((truck) => {
    const date = chosen.get(`${id} ${truck.promised}`)
    return { ...truck, id, customer, part: trucks.length > 1, date: date && date > holds(truck) ? date : holds(truck) }
  }))
}

const dirty = computed(() => rows.value.some((row) => row.date !== holds(row)))

const { form, busy, error, clear } = useSubmit(async () => {
  const orders = rows.value.map(({ id, date, part, promised, ships }) => ({ id, promised: date === null ? '' : new Date(`${date}T12:00`).toISOString(), ships, ...(part && { was: promised }) }))
  // Refused because the plan has moved: the dates of now stand there, and what is on time again is not asked for any more.
  await send('promiseNewDates', { body: { orders }, count: orders.length, onFailure: 'throw' }).catch((failure: unknown) => { fill(); throw failure })
  open.value = false
  emit('done')
})
watch(open, (is) => {
  if (!is) return
  clear()
  rows.value = []
  fill()
}, { immediate: true })
</script>

<template>
  <Dialog v-model="open" :title="t('erp.promise.title')" :description="t('erp.promise.text')" :busy="busy" :dirty="dirty">
    <form id="promise-dates" class="rows" v-bind="form">
      <div v-for="row in rows" :key="`${row.id} ${row.promised}`" class="row">
        <p><strong>{{ row.customer }}</strong><span>{{ words.say(row.part ? 'erp.promise.wasPart' : 'erp.promise.was', { day: row.promised, ships: row.ships }) }}</span></p>
        <Field :label="t('erp.promise.date', { order: row.id })" required><DateField v-model="row.date" :name="row.part ? `${row.id}.${dayOf(new Date(row.promised))}` : row.id" :min="holds(row)" :blocked="weekend" /></Field>
      </div>
      <p v-if="count === 0">{{ t('erp.promise.none') }}</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
    </form>
    <template #actions>
      <Button :disabled="busy" @click="open = false">{{ t('erp.promise.keep') }}</Button>
      <Button v-if="count > 0" type="submit" form="promise-dates" variant="primary" data-action="promiseNewDates" :loading="busy">{{ t('erp.promise.send', { n: count }, count) }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.rows { display: grid; gap: var(--ui-space-4); }
.row { display: grid; grid-template-columns: minmax(0, 1fr) 12rem; gap: var(--ui-space-4); align-items: end; }
.row + .row { padding-block-start: var(--ui-space-4); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.row p { display: grid; margin: 0; }
.row span { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.error { margin: 0; color: var(--ui-danger); }
@media (max-width: 34rem) { .row { grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-2); } }
</style>
