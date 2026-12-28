<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from '../Button/Button.vue'
import Table, { type TableColumn } from '../Table/Table.vue'
import { own } from '../changed'
import { formatNumber } from '../format'
import Distribution, { type Bin, type OpenItem } from './Distribution.vue'

const { locale } = useI18n()
const route = useRoute()
const router = useRouter()
/** The address says which issue is looked at, and the list below shows it. */
const lookAt = (issue?: string) => ({ query: { ...route.query, issue } })

const finished = ref([5, 17, 12, 12, 5, 2, 1, 0, 2, 0])
const days = computed<Bin[]>(() => finished.value.map((count, index) => ({ key: String(index + 1), to: index + 1, label: length(index + 1), short: String(index + 1), count })))
const open = ref([
  { key: 'APP-137', what: 'Export of the room plan as a drawing', days: 1, who: 'Bo Li' },
  { key: 'FW-211', what: 'Clock drifts after a week without a network', days: 2, who: 'Ingrid Kolstad' },
  { key: 'FW-212', what: 'Log the last twenty restarts', days: 2, who: 'Tomasz Wieczorek' },
  { key: 'APP-134', what: 'Rooms in the order they stand in the house', days: 2, who: 'Priya Raman' },
  { key: 'HW-89', what: 'Second source for the relay', days: 3, who: 'Henrike Vogt' },
  { key: 'HW-92', what: 'Label for the new housing', days: 3, who: 'Henrike Vogt' },
  { key: 'FW-209', what: 'Quieter fan curve at night', days: 4, who: 'Ingrid Kolstad' },
  { key: 'FW-206', what: 'Setting the time zone fails in Lisbon', days: 5, who: 'Tomasz Wieczorek' },
  { key: 'APP-131', what: 'Pair a controller by scanning its code', days: 6, who: 'Daniel Osei' },
  { key: 'HW-88', what: 'Rework the antenna match on board C', days: 6, who: 'Matteo Ferrante' },
  { key: 'FW-214', what: 'Radio drops off the mesh after a brown-out', days: 10, who: 'Tomasz Wieczorek' },
])
const waiting = computed<OpenItem[]>(() => open.value.map(({ key, days: value }) => ({ key, label: key, value, to: lookAt(key) })))
const total = computed(() => finished.value.reduce((sum, count) => sum + count, 0))
const chosen = ref<string | null>(null)
function choose(bar: string | null): void {
  chosen.value = bar
  void router.replace(lookAt())
}
const issue = computed(() => open.value.find(({ key }) => key === route.query['issue']))
const old = computed(() => (issue.value ? [issue.value] : open.value.filter(each => (chosen.value === null ? each.days > 5 : each.days === Number(chosen.value))).sort((a, b) => b.days - a.days)))
const length = (value: number) => (value === 1 ? '1 day' : `${value} days`)
/** What the list below holds, and against what. */
const listed = computed(() => (issue.value ? `${issue.value.key}, open for ${length(issue.value.days)}` : chosen.value === null ? 'Open longer than 85 of 100 took' : `Open for ${length(Number(chosen.value))}`))
const reads = ref<Record<'first' | 'later', 'failed' | 'trying' | 'done'>>({ first: 'failed', later: 'failed' })
function again(read: 'first' | 'later'): void {
  reads.value[read] = 'trying'
  setTimeout(() => { reads.value[read] = 'done' }, 900)
}
const columns: TableColumn[] = [{ key: 'key', label: 'Issue' }, { key: 'what', label: 'What', wrap: true }, { key: 'who', label: 'Who', hideOnPhone: true }, { key: 'days', label: 'Open for', align: 'end' }]
const finish = (key: string) => own(() => {
  const ready = open.value.find(each => each.key === key)!
  open.value = open.value.filter(each => each !== ready)
  finished.value = finished.value.map((count, index) => (index + 1 === ready.days ? count + 1 : count))
})

/** How long a customer takes to pay, in ranges, the last one without an end. */
const payment: Bin[] = [
  { key: 'w1', to: 7, label: 'Up to 7 days', short: 'up to 7', count: 38 }, { key: 'w2', to: 14, label: '8 to 14 days', short: '8 to 14', count: 121 },
  { key: 'w3', to: 21, label: '15 to 21 days', short: '15 to 21', count: 64 }, { key: 'w4', to: 30, label: '22 to 30 days', short: '22 to 30', count: 29 },
  { key: 'w6', to: 45, label: '31 to 45 days', short: '31 to 45', count: 11 }, { key: 'more', to: null, label: 'Over 45 days', short: 'over 45', count: 6 },
]
const invoices: OpenItem[] = [['0202', 6], ['0199', 9], ['0197', 12], ['0190', 13], ['0189', 13], ['0188', 14], ['0185', 25], ['0174', 57]].map(([key, value]) => ({ key: String(key), label: String(key), value: Number(value) }))
</script>

<template>
  <section>
    <h2>How long does an issue take?</h2>
    <div class="stack">
      <p>{{ formatNumber(total, locale) }} issues are done since 18 January, half of them within 3 working days, 85 of 100 within 5.</p>
      <Distribution
        :model-value="issue ? null : chosen" label="Working days until an issue is done, since 18 January" :bins="days" axis="Working days" counted="Finished" :open="waiting" open-label="Open now"
        :marks="[{ value: 3, label: 'Half within 3 days' }, { value: 5, label: '85 of 100 within 5 days' }]" @update:model-value="choose"
      />
      <div class="listed">
        <h3>{{ listed }}</h3>
        <Button v-if="issue || chosen !== null" size="sm" variant="ghost" @click="choose(null)">Back to the late ones</Button>
      </div>
      <Table :columns="columns" :rows="old" row-key="key" :caption="listed">
        <template #cell-days="{ row }">{{ length(row.days) }}</template>
        <template #actions="{ row }"><Button size="sm" variant="ghost" @click="finish(row.key)">Done</Button></template>
        <template #empty>{{ chosen === null ? 'No open issue is older than 5 working days.' : `Nothing is open for ${length(Number(chosen))}.` }}</template>
      </Table>
    </div>
  </section>
  <section>
    <h2>When customers pay, and who has not yet</h2>
    <div class="stack">
      <p>9 of 10 pay within 27 days. Two are past the 14 days they have: 0185 and 0174.</p>
      <Distribution label="Days until an invoice is paid, this year" :bins="payment" axis="Days after the invoice" counted="Paid" :open="invoices" open-label="Not paid yet" :marks="[{ value: 14, label: 'Due after 14 days' }]" />
    </div>
  </section>
  <section>
    <h2>Too few to say, and one that takes far too long</h2>
    <div class="grid">
      <Distribution label="Working days until an issue is done" height="6rem" :bins="days.slice(0, 5).map((bin, index) => ({ ...bin, count: [0, 2, 1, 0, 1][index]! }))" axis="Working days" counted="Finished" note="Too few finished issues for a statement (4 of 10)." />
      <Distribution label="Minutes per run" height="6rem" :bins="[1, 2, 3, 4, 5].map(to => ({ key: String(to), to, label: `${to} min`, short: String(to), count: to === 2 ? 1284 : 0 }))" axis="Minutes" counted="Runs" :marks="[{ value: 2, label: 'All within 2 min' }]" :open="[{ key: 'a', label: 'R-2419', value: 24 }]" open-label="Running" />
    </div>
  </section>
  <section>
    <h2>Loading, nothing there, not answered</h2>
    <div class="grid">
      <Distribution label="Days until paid" :bins="[]" axis="Days" counted="Paid" loading height="6rem" />
      <Distribution label="Days until paid" :bins="[]" axis="Days" counted="Paid"><template #empty>No invoice has been paid yet.</template></Distribution>
      <Distribution label="Days until paid" height="6rem" :bins="reads.first === 'done' ? payment : []" axis="Days" counted="Paid" :loading="reads.first === 'trying'" :error="reads.first === 'done' ? undefined : 'The payments could not be read.'" @retry="again('first')" />
      <Distribution label="Days until paid" height="6rem" :bins="payment" axis="Days" counted="Paid" :loading="reads.later === 'trying'" :error="reads.later === 'done' ? undefined : 'Not updated since 08:52.'" @retry="again('later')" />
    </div>
  </section>
</template>

<style scoped>
.stack { display: grid; gap: var(--ui-space-5); }
.stack p, .stack h3 { margin: 0; }
.listed { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; column-gap: var(--ui-space-4); min-height: var(--ui-control-h-sm); margin-block-end: calc(-1 * var(--ui-space-3)); }
.stack h3 { font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 22rem), 1fr)); gap: var(--ui-space-8); }
</style>
