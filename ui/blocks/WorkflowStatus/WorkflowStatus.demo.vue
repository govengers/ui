<script setup lang="ts">
import { computed, provide, ref, shallowRef } from 'vue'
import { ApiError, mutation, type LiveConnection, type LivePair, type MutationTarget } from '@/api/runtime'
import { livePairKey, useLive } from '@/api/vue'
import { live, type ItemParameters, type Order, type OrderStatus } from '@/fake/api'
import { engine, pair } from '@/fake/live'
import WorkflowStatus from './WorkflowStatus.vue'
import type { WorkflowEntry, WorkflowState, WorkflowTransition } from './workflow'
import Button from '../../Button/Button.vue'
import Toast from '../../Toast/Toast.vue'
import { formatCurrency } from '../../format'
import { provideUndo } from '../../undo'

provideUndo()

// The fake api has no updateOrder (D50), so the connection handed to the block answers it from the
// store after a moment, refusing a move the order does not allow. The update pushes as a real one would.
interface Move { status: OrderStatus; reason?: string | undefined }
const sendInvoice = mutation<ItemParameters, object, Order>({ name: 'sendInvoice', method: 'POST', path: '/invoices/{id}/send', pathParameters: ['id'], body: true, content: true })
const updateOrder = mutation<ItemParameters, Move, Order>({ name: 'updateOrder', method: 'PATCH', path: '/orders/{id}', pathParameters: ['id'], body: true, content: true })
const allowed: Record<OrderStatus, OrderStatus[]> = { draft: ['open', 'cancelled'], open: ['paid', 'cancelled', 'draft'], paid: ['shipped'], shipped: [], cancelled: [] }
const real = pair.value.connection
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function answer(target: MutationTarget<any, any, unknown>, parameters: any, body: any): Promise<unknown> {
  if (target.name === sendInvoice.name) {
    await new Promise((resolve) => setTimeout(resolve, 400))
    throw new ApiError(422, { code: 'invalid', message: 'The order number is still missing. Add it to the invoice first.' })
  }
  if (target.name !== updateOrder.name) return real.call(target, parameters, body)
  const { status, reason } = body as Move
  await new Promise((resolve) => setTimeout(resolve, 400))
  const row = engine.store.tables.orders.find((candidate) => candidate.id === id)
  if (!row || !allowed[row.status].includes(status)) throw new ApiError(409, { code: 'conflict', message: `A ${row?.status} order cannot become ${status}.` })
  if (status === 'draft') history.value.pop()
  else history.value.push({ state: status, at: new Date().toISOString(), by: 'Aylin Demir', text: reason })
  return engine.store.update('orders', id, { status })
}
const connection = new Proxy(real, { get: (target, key) => (key === 'call' ? answer : Reflect.get(target, key)) }) as LiveConnection
provide(livePairKey, shallowRef<LivePair>({ ...pair.value, connection }))

const ago = (days: number, hours = 0): string => new Date(Date.now() - (days * 24 + hours) * 3_600_000).toISOString()

// The first draft of the seeded orders, put back to draft on every visit.
const id = engine.store.tables.orders.find((row) => row.status === 'draft')?.id ?? 'ord-0001'
const history = ref<WorkflowEntry[]>([])
function reset(): void {
  engine.store.update('orders', id, { status: 'draft' })
  history.value = [{ state: 'draft', at: ago(2, 3), by: 'Ruth Zellmer' }]
}
reset()
const order = useLive(live['orders.item'], { id })

const states: WorkflowState[] = [
  { key: 'draft', label: 'Draft' },
  { key: 'open', label: 'Open' },
  { key: 'paid', label: 'Paid' },
  { key: 'shipped', label: 'Shipped', tone: 'success' },
  { key: 'cancelled', label: 'Cancelled', tone: 'danger', exit: true },
]
const move = (status: OrderStatus): Pick<WorkflowTransition, 'to' | 'call' | 'params' | 'body'> => ({ to: status, call: updateOrder, params: { id }, body: (reason?: string) => ({ status, reason }) })
const transitions = computed((): WorkflowTransition[] => {
  const row = order.data.value
  if (!row) return []
  const { number } = row
  const cancel: WorkflowTransition = {
    ...move('cancelled'), label: 'Cancel order', danger: true, title: `Cancel ${number}?`, confirm: 'The customer gets an email, and the reserved stock is released.', keep: 'Keep the order',
    reason: { label: 'Why is it being cancelled?', required: true },
  }
  if (row.status === 'draft') return [{ ...move('open'), label: 'Confirm order', done: `${number} is confirmed`, undo: () => answer(updateOrder, { id }, { status: 'draft' }) }, cancel]
  if (row.status === 'open') return [{ ...move('paid'), label: 'Mark as paid', title: `Mark ${number} as paid?`, confirm: `${formatCurrency(row.total, 'en', 'EUR')} is recorded as received today.`, keep: 'Not yet' }, cancel]
  if (row.status === 'paid') return [{ ...move('shipped'), label: 'Ship', title: `Ship ${number}?`, confirm: 'The customer gets an email with the tracking number now.' }]
  return []
})

const invoiceStates: WorkflowState[] = [
  { key: 'draft', label: 'Draft' }, { key: 'checked', label: 'Checked', tone: 'info' }, { key: 'approved', label: 'Approved' }, { key: 'paid', label: 'Paid', tone: 'success' },
  { key: 'rejected', label: 'Rejected', tone: 'danger', exit: true },
]
const checked: WorkflowEntry[] = [{ state: 'draft', at: ago(6), by: 'Bo Li' }, { state: 'checked', at: ago(1, 4), by: 'Aylin Demir' }]
const back: WorkflowEntry[] = [...checked, { state: 'draft', at: ago(0, 2), by: 'Ruth Zellmer', text: 'The order number is missing, and we agreed on €643.50 for the crane, not €690.00.' }]
const refused: WorkflowTransition[] = [{ to: 'checked', label: 'Send again', call: sendInvoice, params: { id: 'RE-2302' }, body: {} }]
const ended: WorkflowEntry[] = [...checked, { state: 'rejected', at: ago(0, 1), by: 'Ruth Zellmer', text: 'We already paid this as RE-2288.' }]
const rows = [
  { number: 'RE-2288', current: 'paid' }, { number: 'RE-2291', current: 'checked' }, { number: 'RE-2307', current: 'rejected' },
]
</script>

<template>
  <section>
    <h2>Order {{ order.data.value?.number }}</h2>
    <WorkflowStatus v-if="order.data.value" :label="`Status of ${order.data.value.number}`" :states="states" :current="order.data.value.status" :transitions="transitions" :history="history" />
    <Button v-if="order.data.value?.status !== 'draft'" class="again" size="sm" @click="reset">Start again</Button>
  </section>

  <section>
    <h2>Waiting for somebody else, and for something that is missing</h2>
    <div class="two">
      <WorkflowStatus label="Status of RE-2291" :states="invoiceStates" current="checked" :history="checked" :transitions="[{ to: 'approved', label: 'Approve', who: 'Ruth Zellmer' }]" />
      <WorkflowStatus label="Status of RE-2304" :states="invoiceStates" current="draft" :history="checked.slice(0, 1)" :transitions="[{ to: 'checked', label: 'Mark as checked', why: 'The document is still being scanned.' }]" />
    </div>
  </section>

  <section>
    <h2>Sent back, and rejected</h2>
    <div class="two">
      <WorkflowStatus label="Status of RE-2302" :states="invoiceStates" current="draft" :history="back" :transitions="refused" />
      <WorkflowStatus label="Status of RE-2307" :states="invoiceStates" current="rejected" :history="ended" :transitions="[]" />
    </div>
  </section>

  <section>
    <h2>In a table</h2>
    <table>
      <tbody>
        <tr v-for="row in rows" :key="row.number">
          <td>{{ row.number }}</td>
          <td><WorkflowStatus compact :label="row.number" :states="invoiceStates" :current="row.current" :history="row.current === 'rejected' ? ended : undefined" :transitions="[]" /></td>
        </tr>
      </tbody>
    </table>
    <Toast />
  </section>
</template>

<style scoped>
.again { margin-block-start: var(--ui-space-3); }
.two { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 26rem), 1fr)); align-items: start; gap: var(--ui-space-8); }
table { width: 100%; max-width: 24rem; border-collapse: collapse; font-size: var(--ui-text-sm); }
td { padding: var(--ui-space-2) var(--ui-space-3) var(--ui-space-2) 0; border-block-end: var(--ui-border-width) solid var(--ui-border); }
td + td { width: 65%; padding-inline-end: 0; }
</style>
