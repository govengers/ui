<script setup lang="ts">
import { computed, ref } from 'vue'
import Activity from './Activity.vue'
import type { ActivityEntry } from './activity'
import Avatar from '../../Avatar/Avatar.vue'
import Button from '../../Button/Button.vue'
import Input from '../../Input/Input.vue'
import { own } from '../../changed'

/** A clock time some days ago, or minutes ago for today. */
const day = (back: number, clock: string): string => {
  const [hours = 0, minutes = 0] = clock.split(':').map(Number)
  const date = new Date()
  date.setDate(date.getDate() - back)
  date.setHours(hours, minutes, 0, 0)
  return date.toISOString()
}
const ago = (minutes: number): string => new Date(Date.now() - minutes * 60_000).toISOString()
const order = { label: 'SO-20418' }

// An order for twelve deck hatches, from the first draft to the day before it leaves.
const order20418 = ref<ActivityEntry[]>([
  { id: 'a01', at: day(9, '10:04'), by: 'Aylin Demir', what: 'drafted {object} after a call with Bo Lindqvist', object: order, icon: 'plus' },
  { id: 'a02', at: day(9, '10:22'), by: 'Aylin Demir', what: 'added 12 deck hatches, 600 x 450' },
  { id: 'a03', at: day(9, '10:31'), by: 'Aylin Demir', what: 'gave a 4% discount' },
  { id: 'a04', at: day(8, '08:15'), by: 'Ruth Zellmer', what: 'approved the discount', icon: 'check', tone: 'success' },
  { id: 'a05', at: day(8, '08:47'), what: 'Confirmation sent to {object}', object: { label: 'bo@lindqvist.example', href: 'mailto:bo@lindqvist.example' }, icon: 'mail' },
  { id: 'a06', at: day(8, '11:02'), by: 'Tomasz Wrona', what: 'reserved 9 hatches in hall 2' },
  { id: 'a07', at: day(7, '14:36'), by: 'Tomasz Wrona', what: 'ordered the missing 3 on {object}', object: { label: 'PO-7731' }, icon: 'shopping-cart' },
  { id: 'a08', at: day(6, '09:10'), by: 'Aylin Demir', what: 'changed the address', changes: [{ field: 'Street', from: 'Quay 4', to: 'Quay 4, gate B' }, { field: 'Contact', from: 'Bo Lindqvist', to: 'Mette Lindqvist' }] },
  { id: 'a09', at: day(1, '11:20'), by: 'Tomasz Wrona', what: 'moved the delivery', icon: 'calendar', changes: [{ from: 'Thursday', to: 'Friday' }] },
  { id: 'a10', at: day(1, '11:48'), by: 'Tomasz Wrona', text: 'Two of the three new hatches arrived with scratched frames. I\'ll return them and take two from the Harbek stock, they don\'t need theirs until next month.' },
  { id: 'a11', at: day(1, '12:05'), by: 'Aylin Demir', text: 'Good. I\'ll let Mette know it is still Friday.' },
  { id: 'a12', at: ago(134), by: 'Ruth Zellmer', what: 'checked all 12 hatches', icon: 'check', tone: 'success' },
  { id: 'a13', at: ago(41), by: 'Tomasz Wrona', what: 'printed the delivery note', icon: 'printer' },
])
const comment = ref('')
let written = 0
function say(): void {
  const text = comment.value.trim()
  if (text === '') return
  own(() => void (order20418.value = [...order20418.value, { id: `own-${++written}`, at: ago(0), by: 'Aylin Demir', text }]))
  comment.value = ''
}

// The same order beside a form: the newest first, and a colleague who goes on working.
const coming: Omit<ActivityEntry, 'id' | 'at'>[] = [
  { by: 'Tomasz Wrona', what: 'packed 12 hatches on 2 pallets', icon: 'package' },
  { by: 'Tomasz Wrona', what: 'booked the truck', icon: 'truck', changes: [{ to: 'Friday, 1:15 PM' }] },
  { by: 'Ruth Zellmer', text: 'The crane papers are in the folder.' },
]
const beside = ref<ActivityEntry[]>(order20418.value.slice(-10))
let came = 0
function colleague(): void {
  const next = coming[came % coming.length]!
  came += 1
  setTimeout(() => { beside.value = [...beside.value, { ...next, id: `new-${came}`, at: ago(0) }] }, 900)
}

// What an agent does, while it does it.
const began = [24, 21, 16, 11, 9, 3].map(ago)
const passed = ref(131)
const running = ref(true)
const paying = ref<string>()
const run = computed<ActivityEntry[]>(() => [
  { id: 'r1', at: began[0]!, what: 'Read what changed between 7.9 and 8.3 of the payment library', icon: 'book', result: '3 calls renamed' },
  { id: 'r2', at: began[1]!, what: 'Found the files that use it', icon: 'search', result: '11 files', detail: { label: 'Show the files', text: 'checkout/pay.ts\ncheckout/refund.ts\ncheckout/receipt.ts\norders/deposit.ts\norders/cancel.ts\nadmin/payouts.ts\nadmin/search.ts\njobs/retry-failed.ts\njobs/daily-report.ts\ntests/pay.test.ts\ntests/refund.test.ts' } },
  { id: 'r3', at: began[2]!, what: 'Updated the renamed calls', icon: 'pencil', result: '+38 -29' },
  { id: 'r4', at: began[3]!, by: 'Jonas Eide', text: 'Leave admin/search.ts alone, Mira is working on it.' },
  { id: 'r5', at: began[4]!, what: 'Ran the unit tests', icon: 'check', tone: 'success', result: '164 passed' },
  running.value
    ? { id: 'r6', at: began[5]!, what: 'Running the checkout tests', running: true, result: `${passed.value} of 218` }
    : { id: 'r6', at: began[5]!, what: 'Ran the checkout tests', icon: 'check', tone: 'success', result: '218 passed' },
  ...(paying.value ? [{ id: 'r7', at: paying.value, what: 'Trying a payment on the test site', running: true }] : []),
])
function finish(): void {
  passed.value += 29
  if (passed.value < 218) return
  running.value = false
  setTimeout(() => { paying.value = ago(0) }, 1200)
}

const failed = ref(true)
const trying = ref(false)
function again(): void {
  trying.value = true
  setTimeout(() => { trying.value = failed.value = false }, 900)
}
</script>

<template>
  <section>
    <h2>The history of an order, with the comments on it</h2>
    <Activity :entries="order20418" :limit="5" :seen="day(1, '11:35')" me="Aylin Demir" label="History of SO-20418" />
    <form class="say" @submit.prevent="say">
      <Avatar name="Aylin Demir" size="sm" aria-hidden="true" />
      <Input v-model="comment" name="comment" placeholder="Write a comment" aria-label="Comment" autocomplete="off" />
      <Button type="submit" data-action="addComment">Comment</Button>
    </form>
  </section>
  <section>
    <h2>Beside a form, newest first, while a colleague is working</h2>
    <div class="beside">
      <Activity :entries="beside" order="newest" :limit="5" me="Aylin Demir" label="Newest changes" />
      <Button size="sm" @click="colleague">Let Tomasz do something</Button>
    </div>
  </section>
  <section>
    <h2>What an agent has done, and is doing now</h2>
    <Activity :entries="run" label="Steps of the run" />
    <Button v-if="running" size="sm" class="step" @click="finish">29 tests later</Button>
  </section>
  <section>
    <h2>Loading, empty, failed</h2>
    <div class="states">
      <Activity :entries="[]" loading label="Loading" />
      <Activity :entries="[]" label="Empty" />
      <Activity :entries="failed ? [] : beside.slice(0, 3)" :error="failed ? 'The history could not be loaded. The server did not answer.' : undefined" :loading="trying" label="Failed" @retry="again" />
    </div>
  </section>
</template>

<style scoped>
.say { display: flex; flex-wrap: wrap; gap: var(--ui-space-3); align-items: center; max-width: 40rem; margin-block-start: var(--ui-space-5); }
.say > :nth-child(2) { flex: 1 1 7rem; min-width: 0; }
.beside { width: min(100%, 22rem); display: grid; gap: var(--ui-space-5); justify-items: start; }
.beside > :first-child { width: 100%; }
.step { margin-block-start: var(--ui-space-4); }
.states { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); gap: var(--ui-space-8); }
</style>
