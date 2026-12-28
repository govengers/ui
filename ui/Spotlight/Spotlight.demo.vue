<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Badge from '../Badge/Badge.vue'
import Button from '../Button/Button.vue'
import Dialog from '../Dialog/Dialog.vue'
import Field from '../Field/Field.vue'
import Icon from '../Icon/Icon.vue'
import Input from '../Input/Input.vue'
import Kbd from '../Kbd/Kbd.vue'
import Table, { type TableColumn } from '../Table/Table.vue'
import type { DriveTarget } from '../agent/types'
import Spotlight from './Spotlight.vue'

// ---- three things on a page ----
const orders = [
  { id: '2612-0148', customer: 'Lindqvist Boats', due: '21.12.2026', total: '€1,240.00', late: true },
  { id: '2612-0151', customer: 'Brückner Treppenbau', due: '02.01.2027', total: '€386.75', late: false },
  { id: '2612-0153', customer: 'Osterloh & Sohn', due: '08.01.2027', total: '€2,915.50', late: false },
]
const columns: TableColumn[] = [
  { key: 'id', label: 'Order' },
  { key: 'customer', label: 'Customer' },
  { key: 'due', label: 'Due' },
  { key: 'total', label: 'Total', align: 'end' },
]
const stops: { target: DriveTarget; text: string }[] = [
  { target: { selector: '[data-page="demo.orders"] tbody tr' }, text: 'This order is late by a week. Late ones always stand first.' },
  { target: { action: 'remindOrders' }, text: 'Writes to everybody who is late. You read the letter before it goes out.' },
  { target: { field: 'orderSearch' }, text: 'A customer, a number or an amount finds the order again.' },
]
const at = ref<number>()
const stop = computed(() => (at.value === undefined ? undefined : stops[at.value]))
onMounted(() => { at.value = 0 })
const go = (by: number) => { at.value = (at.value ?? 0) + by < stops.length ? (at.value ?? 0) + by : undefined }
const search = ref('')
const reminded = ref(false)
const rows = computed(() => orders.filter(({ id, customer, total }) => `${id} ${customer} ${total}`.toLowerCase().includes(search.value.trim().toLowerCase())))
const letter = ref(false)
function remind(): void {
  reminded.value = true
  letter.value = false
}

// ---- in a dialog ----
const asking = ref(false)
/** One thing at a time: another example ends the walk above. */
function show(what: () => void): void {
  at.value = undefined
  what()
}
const pointing = ref(false)
const reason = ref('')

// ---- not there yet ----
const early = ref(false)
const discount = ref(false)

// ---- with keys ----
const hint = ref(false)
</script>

<template>
  <section>
    <h2>Three things on an order list</h2>
    <div class="page" data-page="demo.orders">
      <div class="bar">
        <Input v-model="search" type="search" name="orderSearch" aria-label="Search orders" placeholder="Search orders" class="search" />
        <Button data-action="remindOrders" @click="show(() => { letter = true })"><template #icon><Icon name="mail" /></template>Send reminders</Button>
      </div>
      <Table :columns="columns" :rows="rows" row-key="id" caption="Orders">
        <template #cell-due="{ row }">{{ row.due }} <Badge v-if="row.late" :variant="reminded ? 'neutral' : 'danger'">{{ reminded ? 'Reminded' : 'Late' }}</Badge></template>
        <template #empty>No order matches "{{ search }}"</template>
      </Table>
      <p><Button v-if="at === undefined" variant="ghost" @click="at = 0"><template #icon><Icon name="play" /></template>Show me again</Button></p>
    </div>
    <Dialog v-model="letter" title="Remind Lindqvist Boats" size="sm">
      <p>Order 2612-0148 was due on 21.12.2026. Please send us the €1,240.00 by 04.01.2027, or tell us what is missing.</p>
      <template #actions><Button @click="letter = false">Cancel</Button><Button variant="primary" @click="remind">Send reminder</Button></template>
    </Dialog>
    <Spotlight
      :target="stop?.target ?? null" :text="stop?.text ?? ''" :step="at === undefined ? undefined : at + 1" :total="stops.length"
      :can-back="at !== undefined && at > 0" can-next :next-label="at === stops.length - 1 ? 'Done' : undefined"
      @next="go(1)" @back="go(-1)" @close="at = undefined"
    />
  </section>
  <section>
    <h2>In an open dialog</h2>
    <Button @click="show(() => { asking = true })">Send the order back</Button>
    <Dialog v-model="asking" title="Send back order 2612-0151" size="sm" @close="pointing = false">
      <Field label="Reason" hint="The customer reads this."><Input v-model="reason" name="reason" /></Field>
      <template #actions>
        <Button @click="pointing = true"><template #icon><Icon name="mouse-pointer" /></template>What goes here?</Button>
        <Button variant="primary" data-action="sendBack" @click="asking = false">Send back</Button>
      </template>
    </Dialog>
    <Spotlight :target="pointing ? { field: 'reason' } : null" text="A sentence the customer can act on: what is missing, and by when." @close="pointing = false" @acted="pointing = false" />
  </section>
  <section>
    <h2>Something that is not on the page yet</h2>
    <div class="bar">
      <Button @click="show(() => { early = true })">Where is the discount?</Button>
      <Button @click="discount = !discount">{{ discount ? 'Hide the discount' : 'Add a discount' }}</Button>
      <Input v-if="discount" name="discount" aria-label="Discount in percent" placeholder="Percent" class="percent" />
    </div>
    <Spotlight :target="early ? { field: 'discount' } : null" text="The percentage goes here. It applies to the whole order." missing-text="It appears once you press Add a discount." can-next next-label="Got it" @next="early = false" @close="early = false" />
  </section>
  <section>
    <h2>With the keys that do the same</h2>
    <Button data-action="openPalette" @click="show(() => { hint = true })"><template #icon><Icon name="search" /></template>Find anything</Button>
    <Spotlight :target="hint ? { action: 'openPalette' } : null" text="Customers, orders and commands, from every page." can-next next-label="Got it" @next="hint = false" @close="hint = false">
      <Kbd keys="mod+k" />
    </Spotlight>
  </section>
</template>

<style scoped>
.page { display: grid; gap: var(--ui-space-4); max-width: 56rem; }
.bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
.search { flex: 1 1 14rem; max-width: 20rem; margin-inline-end: auto; }
.percent { width: 8rem; }
</style>
