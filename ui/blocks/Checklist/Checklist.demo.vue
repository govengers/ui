<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import Checklist from './Checklist.vue'
import { standing, type Check } from './checklist'
import Button from '../../Button/Button.vue'

// A truck at the ramp: two pallets are missing, the customs number is still being asked for.
const truck = ref<Check[]>([
  { key: 'pallets', label: 'Pallets 9 and 12 are not scanned', state: 'failed', text: 'Last seen in hall 2 at 11:20 AM', action: 'Scan pallets' },
  { key: 'customs', label: 'Checking the customs number', state: 'running', text: 'Lindqvist Boats, SE556041-7203' },
  { key: 'weight', label: 'The weight is within the limit', state: 'done', text: '8,940 of 11,500 kg' },
  { key: 'papers', label: 'Delivery note and freight papers are printed', state: 'done' },
  { key: 'cold', label: 'The paint was kept above 5 °C', state: 'done', text: 'Lowest 7.4 °C, last night' },
  { key: 'straps', label: 'I have checked the straps on every pallet', state: 'open', manual: true },
  { key: 'ramp', label: 'The truck arrives 20 minutes before the ramp is free', state: 'warning', text: 'Arrives 1:10 PM, free from 1:30 PM', action: 'Call the driver' },
])
const set = (key: string, change: Partial<Check>): void => { truck.value = truck.value.map((check) => (check.key === key ? { ...check, ...change } : check)) }
const timers: number[] = []
const later = (ms: number, run: () => void): void => void timers.push(window.setTimeout(run, ms))
onMounted(() => later(6000, () => set('customs', { state: 'done', label: 'The customs number is valid' })))
onBeforeUnmount(() => timers.forEach((timer) => clearTimeout(timer)))
function settle(key: string): void {
  if (key === 'pallets') {
    set(key, { state: 'running', label: 'Looking for pallets 9 and 12', text: 'Hall 2, rows 14 to 18', action: undefined })
    later(900, () => set(key, { state: 'done', label: 'All 14 pallets are scanned', text: 'The last two in hall 2, row 16' }))
  } else set(key, { state: 'done', label: 'The driver will wait at the gate until 1:30 PM', text: 'Arrives 1:10 PM' })
}
const list = ref<InstanceType<typeof Checklist> | null>(null)
const left = ref(false)
const gone = ref<HTMLElement | null>(null)
async function send(): Promise<void> {
  if (await list.value?.toFirst()) return
  // It is a record now: nobody unticks a box of a truck that is on the road.
  truck.value = truck.value.map((check) => ({ ...check, manual: false, action: undefined, ...(check.state === 'warning' ? { label: 'The truck arrived 20 minutes before the ramp was free', text: 'Arrived 1:10 PM, free from 1:30 PM' } : {}) }))
  left.value = true
  await nextTick()
  gone.value?.focus()
}

const plan: Check[] = [
  { key: 'read', label: 'Read what changed since 7.9', state: 'done' },
  { key: 'find', label: 'Find where it is used', state: 'done', text: '11 files' },
  { key: 'update', label: 'Update the package', state: 'done' },
  { key: 'rename', label: 'Update the renamed calls', state: 'done' },
  { key: 'test', label: 'Run the checkout tests', state: 'running', text: '131 of 218' },
  { key: 'pay', label: 'Try a payment on the test site', state: 'open' },
  { key: 'note', label: 'Write to all customers', state: 'skipped', text: 'Removed by Jonas Eide' },
  { key: 'review', label: 'Ask Jonas Eide for a review', state: 'open' },
]
const stuck = plan.map((check): Check => (check.key === 'test' ? { ...check, state: 'failed', label: 'The checkout tests failed', text: 'Refund of a partly paid order: 12.40 instead of 12.41' } : check))
const finished = plan.map((check): Check => ({ ...check, state: check.state === 'skipped' ? 'skipped' : 'done', ...(check.key === 'test' ? { text: '218 passed' } : {}) }))
// The month end of the same company: long enough for groups.
const month: Check[] = [
  { key: 'lines', group: 'Bank', label: 'Every line has a document', state: 'done', text: '64 lines' },
  { key: 'balance', group: 'Bank', label: 'The balance matches the statement', state: 'done', text: '48,206.17 EUR' },
  { key: 'hours', group: 'Invoices', label: '6.5 hours are not billed yet', state: 'failed', text: 'Gate repair, Dec 14', action: 'Bill hours' },
  { key: 'late', group: 'Invoices', label: 'RE-2291 is 12 days late', state: 'warning', text: 'Halvorsen Energy, 418.60 EUR', action: 'Write a reminder' },
  { key: 'sent', group: 'Invoices', label: 'No invoice is still a draft', state: 'done' },
  { key: 'count', group: 'Stock', label: 'The count is signed', state: 'done', text: 'Aylin Demir, Dec 23' },
  { key: 'moved', group: 'Stock', label: 'Nothing was booked after the count', state: 'done' },
]
const unread = ref(true)
const settled = ref<string[]>([])
const december = computed(() => month.map((check): Check => (settled.value.includes(check.key) ? { ...check, state: 'done', label: { late: 'The reminder for RE-2291 is on its way', hours: '6.5 hours are billed with RE-2309' }[check.key] ?? check.label } : check)))
/** An earlier month, with nothing left. */
const closed = (lines: string, balance: string, signed: string): Check[] => month.filter(({ state }) => state === 'done').map((check): Check => ({ ...check, group: undefined, text: { lines, balance, count: signed }[check.key] }))
const november = closed('71 lines', '51,480.32 EUR', 'Aylin Demir, Nov 24')
const october = closed('58 lines', '39,914.75 EUR', 'Bo Li, Oct 23')
</script>

<template>
  <section>
    <h2>Before the truck leaves</h2>
    <div class="column">
      <Checklist ref="list" title="Delivery 2188 to Lindqvist Boats" :checks="truck" @settle="settle" @tick="(key, done) => set(key, { state: done ? 'done' : 'open' })" />
      <p v-if="left" ref="gone" class="gone" tabindex="-1">The truck left at 1:42 PM.</p>
      <Button v-else :variant="standing(truck).blocking.length > 0 ? 'secondary' : 'primary'" @click="send">Release truck</Button>
    </div>
  </section>
  <section>
    <h2>An agent's plan while it works</h2>
    <div class="two">
      <Checklist title="Update the payment library to 8.3" plan :checks="plan" />
      <div class="lines">
        <Checklist title="Update the payment library to 8.3" plan compact :checks="plan" />
        <Checklist title="Update the payment library to 8.3" plan compact :checks="stuck" />
        <Checklist title="The payment library is at 8.3" plan compact :checks="finished" />
      </div>
    </div>
  </section>
  <section>
    <h2>A month-end close in groups, one with nothing left, one still loading, one that failed</h2>
    <div class="two">
      <Checklist title="Closing December" :checks="december" @settle="(key) => settled.push(key)" />
      <Checklist title="Closing November" :checks="november" />
      <Checklist title="Closing January" :checks="[]" loading />
      <Checklist title="Closing October" :checks="unread ? [] : october" :error="unread ? 'The checks could not be loaded. The server did not answer.' : undefined" @retry="unread = false" />
    </div>
  </section>
</template>

<style scoped>
.column { display: grid; justify-items: start; gap: var(--ui-space-5); max-width: 36rem; }
.column > .ui-checklist { width: 100%; }
.two { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 25rem), 1fr)); align-items: start; gap: var(--ui-space-8); }
.lines { display: grid; gap: var(--ui-space-4); }
.gone { font-weight: var(--ui-weight-medium); }
</style>
