<script setup lang="ts">
// New dates for the orders that stay late: each starts at the day the plan can hold, and can be put
// further out. The dialog asks only for what is missing, everything can be taken back.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import { useSubmit } from '../../../../../ui/submit'
import { useCommands } from '../commands'
import { useWords } from '../words'

const open = defineModel<boolean>({ required: true })
interface Late { id: string; customer: string; promised: string; /** The day the plan can hold. */ ships: string }
const props = defineProps<{ orders: readonly Late[] }>()
const emit = defineEmits<{ done: [] }>()
const { t } = useI18n()
const words = useWords()
const send = useCommands()

/** What <input type="date"> holds, in the reader's own zone. */
const asDate = (moment: string): string => new Date(moment).toLocaleDateString('sv-SE')
const rows = ref<{ order: Late; date: string }[]>([])
watch(open, (is) => { if (is) rows.value = props.orders.map((order) => ({ order, date: asDate(order.ships) })) }, { immediate: true })
const count = computed(() => rows.value.length)

const { form, busy, error } = useSubmit(async () => {
  const orders = rows.value.map(({ order, date }) => ({ id: order.id, promised: new Date(`${date}T12:00`).toISOString() }))
  await send('promiseNewDates', { body: { orders }, count: orders.length, onFailure: 'throw' })
  open.value = false
  emit('done')
})
</script>

<template>
  <Dialog v-model="open" :title="t('erp.promise.title')" :description="t('erp.promise.text')" :busy="busy">
    <form id="promise-dates" class="rows" v-bind="form">
      <div v-for="row in rows" :key="row.order.id" class="row">
        <p><strong>{{ row.order.customer }}</strong><span>{{ words.say('erp.promise.was', { day: row.order.promised, ships: row.order.ships }) }}</span></p>
        <Field :label="t('erp.promise.date', { order: row.order.id })" required><Input v-model="row.date" type="date" :name="row.order.id" :min="asDate(row.order.ships)" required /></Field>
      </div>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
    </form>
    <template #actions>
      <Button :disabled="busy" @click="open = false">{{ t('erp.promise.keep') }}</Button>
      <Button type="submit" form="promise-dates" variant="primary" data-action="promiseNewDates" :loading="busy">{{ t('erp.promise.send', { n: count }, count) }}</Button>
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
