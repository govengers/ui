<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import Badge from '../Badge/Badge.vue'
import Button from '../Button/Button.vue'
import Dialog from '../Dialog/Dialog.vue'
import Field from '../Field/Field.vue'
import Icon from '../Icon/Icon.vue'
import Input from '../Input/Input.vue'
import Kbd from '../Kbd/Kbd.vue'
import Table, { type TableColumn } from '../Table/Table.vue'
import type { DriveTarget } from '../agent/types'
import { useShortcuts } from '../shortcuts'
import Spotlight from './Spotlight.vue'

// ---- three things on a page ----
const orders = [
  { id: '2612-0148', customer: 'Lindqvist Boats', due: 'Dec 21, 2026', total: '€1,240.00', late: true },
  { id: '2612-0151', customer: 'Brückner Treppenbau', due: 'Jan 2, 2027', total: '€386.75', late: false },
  { id: '2612-0153', customer: 'Osterloh & Sohn', due: 'Jan 8, 2027', total: '€2,915.50', late: false },
]
const columns: TableColumn[] = [
  { key: 'id', label: 'Order' },
  { key: 'customer', label: 'Customer' },
  { key: 'due', label: 'Due' },
  { key: 'total', label: 'Total', align: 'end' },
]
const stops: { target: DriveTarget; text: string }[] = [
  { target: { selector: '[data-page="demo.orders"] [data-key="2612-0148"]' }, text: 'This one should have been paid by Dec 21, 2026. Late orders always stand first.' },
  { target: { action: 'remindOrders' }, text: 'Writes to everybody who is late. You read the letter before it goes out.' },
  { target: { field: 'orderSearch' }, text: 'A customer, a number or an amount finds the order again.' },
]
const at = ref<number>()
const stop = computed(() => (at.value === undefined ? undefined : stops[at.value]))
onMounted(() => { at.value = 0 })
/** From the start, with all orders there: a search may have taken away what is spoken about. */
function again(): void {
  hint.value = undefined
  search.value = ''
  at.value = 0
}
const go = (by: number) => { at.value = (at.value ?? 0) + by < stops.length ? (at.value ?? 0) + by : undefined }
const search = ref('')
const reminded = ref(false)
const rows = computed(() => orders.filter(({ id, customer, total }) => `${id} ${customer} ${total}`.toLowerCase().includes(search.value.trim().toLowerCase())))
const letter = ref(false)
function remind(): void {
  reminded.value = true
  letter.value = false
}

// ---- one hint at a time ----
const hint = ref<'reason' | 'discount' | 'key'>()
function show(what?: 'reason' | 'discount' | 'key'): void {
  at.value = undefined
  hint.value = what
}
const over = (): void => { hint.value = undefined }

// ---- in a dialog ----
const asking = ref(false)
const reason = ref('')
const unsaid = ref(false)
/** Why it went back, once it has. */
const returned = ref('')
function ask(): void {
  show()
  reason.value = returned.value
  unsaid.value = false
  asking.value = true
}
function sendBack(): void {
  unsaid.value = reason.value.trim() === ''
  if (unsaid.value) return
  returned.value = reason.value.trim()
  asking.value = false
}

// ---- not there yet ----
const discount = ref(false)
const percent = ref('')
const total = computed(() => 1240 * (1 - Math.min(100, Math.max(0, discount.value ? Number(percent.value) || 0 : 0)) / 100))
const euro = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' })

// ---- with keys ----
const finder = useTemplateRef<HTMLElement>('finder')
const wanted = ref('')
const found = computed(() => orders.filter(({ id, customer }) => `${id} ${customer}`.toLowerCase().includes(wanted.value.trim().toLowerCase())))
useShortcuts('Orders', [{ keys: 'f', label: 'Find an order', run() { over(); finder.value?.querySelector('input')?.focus() } }])
</script>

<template>
  <section>
    <h2>Three things on an order list</h2>
    <div class="page" data-page="demo.orders">
      <div class="bar">
        <Input v-model="search" type="search" name="orderSearch" aria-label="Search orders" placeholder="Search orders" class="search" />
        <Button data-action="remindOrders" @click="show(); letter = true"><template #icon><Icon name="mail" /></template>Send reminders</Button>
      </div>
      <Table :columns="columns" :rows="rows" row-key="id" caption="Orders">
        <template #cell-due="{ row }">{{ row.due }} <Badge v-if="row.late" :variant="reminded ? 'neutral' : 'danger'">{{ reminded ? 'Reminded' : 'Late' }}</Badge></template>
        <template #empty>No order matches "{{ search }}"</template>
      </Table>
      <p><Button v-if="at === undefined" variant="ghost" @click="again"><template #icon><Icon name="play" /></template>Show me again</Button></p>
    </div>
    <Dialog v-model="letter" title="Remind Lindqvist Boats" size="sm">
      <p>Order 2612-0148 was due on Dec 21, 2026. Please send us the €1,240.00 by Jan 4, 2027, or tell us what is missing.</p>
      <template #actions><Button @click="letter = false">Cancel</Button><Button variant="primary" @click="remind">Send reminder</Button></template>
    </Dialog>
    <Spotlight
      :target="stop?.target ?? null" :text="stop?.text ?? ''" :step="at === undefined ? undefined : at + 1" :total="stops.length"
      :can-back="at !== undefined && at > 0" can-next
      @next="go(1)" @back="go(-1)" @close="at = undefined"
    />
  </section>
  <section>
    <h2>In an open dialog</h2>
    <Button @click="ask">Send the order back</Button>
    <p v-if="returned" class="note" role="status">Order 2612-0151 went back to Brückner Treppenbau: {{ returned }}</p>
    <Dialog v-model="asking" title="Send back order 2612-0151" size="sm" @close="over">
      <Field label="Reason" hint="The customer reads this." :error="unsaid ? 'Write what is wrong with it.' : undefined"><Input v-model="reason" name="reason" @update:model-value="unsaid = false" /></Field>
      <template #actions>
        <Button @click="show('reason')"><template #icon><Icon name="mouse-pointer" /></template>What goes here?</Button>
        <Button variant="primary" data-action="sendBack" @click="sendBack">Send back</Button>
      </template>
    </Dialog>
    <Spotlight :target="hint === 'reason' ? { field: 'reason' } : null" text="A sentence the customer can act on: what is missing, and by when." @close="over" @acted="over" />
  </section>
  <section>
    <h2>Something that is not on the page yet</h2>
    <div class="bar">
      <Button @click="show('discount')">Where is the discount?</Button>
      <Button data-action="toggleDiscount" @click="discount = !discount">{{ discount ? 'Hide the discount' : 'Add a discount' }}</Button>
      <Input v-if="discount" v-model="percent" inputmode="decimal" name="discount" aria-label="Discount in percent" placeholder="Percent" class="percent" />
    </div>
    <p class="note">Order 2612-0148: {{ euro.format(total) }}</p>
    <Spotlight
      :target="hint !== 'discount' ? null : discount ? { field: 'discount' } : { action: 'toggleDiscount' }"
      :text="discount ? 'The percentage goes here. It comes off the whole order.' : 'Press this first: the field for the percentage comes with it.'"
      :can-next="discount" next-label="Got it" @next="over" @close="over"
    />
  </section>
  <section>
    <h2>With the key that does the same</h2>
    <div ref="finder" class="bar">
      <Input v-model="wanted" type="search" name="orderFind" aria-label="Find an order" placeholder="Find an order" class="search" />
      <Button @click="show('key')">Is there a key for this?</Button>
    </div>
    <p v-if="wanted" class="note">{{ found.length === 1 ? `1 order: ${found[0]!.id}, ${found[0]!.customer}` : `${found.length} orders` }}</p>
    <Spotlight :target="hint === 'key' ? { field: 'orderFind' } : null" text="While you are not typing, this key brings you here from the whole page." can-next next-label="Got it" @next="over" @close="over">
      <Kbd keys="f" />
    </Spotlight>
  </section>
</template>

<style scoped>
.page { display: grid; gap: var(--ui-space-4); max-width: 56rem; }
.bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
.search { flex: 1 1 14rem; max-width: 20rem; }
.page .search { margin-inline-end: auto; }
.percent { width: 8rem; }
.note { margin-block-start: var(--ui-space-3); color: var(--ui-ink-2); }
</style>
