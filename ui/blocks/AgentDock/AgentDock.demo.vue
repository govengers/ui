<script setup lang="ts">
import { computed, defineComponent, nextTick, onBeforeUnmount, provide, ref, shallowReactive, shallowRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { createLivePair, mutation, type LiveConnection, type LivePair, type MutationTarget, type NoParameters } from '@/api/runtime'
import { livePairKey, useLiveList } from '@/api/vue'
import { calls, live } from '@/fake/api'
import { demoPath, planOf, repliesOf, replyTo, seedExchange, sourcesOf, startFakeAgent } from '@/fake/agent'
import type { Customer, Message } from '@/fake/data'
import { createFakeEngine } from '@/fake/engine'
import { engine, pair } from '@/fake/live'
import { company } from '@/fake/people'
import { starter } from '@/fake/starter'
import AppShell, { type NavItem } from '../../AppShell/AppShell.vue'
import Badge from '../../Badge/Badge.vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import Input from '../../Input/Input.vue'
import Menu from '../../Menu/Menu.vue'
import Page from '../../Page/Page.vue'
import PageHeader from '../../PageHeader/PageHeader.vue'
import { formatCurrency, formatDate } from '../../format'
import type { ComposerChip, ComposerTrigger } from '../Composer/composer'
import AgentAnswer from './AgentAnswer.vue'
import AgentDock from './AgentDock.vue'
import type { AgentApproval } from './approval'
import type { AgentMode, ChatMessage } from './dock'
import type { AgentStep } from './steps'

// A scripted agent answers here, from the data of the page. The fake api has no call that stops, repeats
// or begins anew, so the connection handed to the dock (Served) answers those three itself.
let stopAgent = startFakeAgent(seedExchange(engine.store))
onBeforeUnmount(() => stopAgent())
const call = (name: string) => mutation<NoParameters, undefined, unknown>({ name, method: 'POST', path: `/conversation/${name}`, pathParameters: [], body: false, content: false })
const cancelAnswer = call('cancelAnswer')
const newConversation = call('newConversation')
const retryAnswer = mutation<{ id: string }, undefined, unknown>({ name: 'retryAnswer', method: 'POST', path: '/conversation/{id}/retry', pathParameters: ['id'], body: false, content: false })
/** Conversations before this one; an application reads them from its server and hands the dock another `conversation`. */
const earlier = shallowRef<{ title: string; messages: Message[] }[]>([{
  title: 'Where is the filter?',
  messages: [
    { id: 'earlier-1', role: 'user', text: 'Where is the filter?', createdAt: new Date(Date.now() - 86_400_000).toISOString() },
    { id: 'earlier-2', role: 'agent', text: replyTo('Where is the filter?').text, createdAt: new Date(Date.now() - 86_398_000).toISOString() },
  ],
}])
function change(messages: Message[]): void {
  stopAgent()
  const now = [...engine.store.tables.conversation]
  earlier.value = [...(now.length > 0 ? [{ title: now.find((message) => message.role === 'user')?.text ?? '', messages: now }] : []), ...earlier.value.filter((one) => one.messages !== messages)]
  for (const { id } of now) engine.store.remove('conversation', id)
  for (const message of messages) engine.store.insert('conversation', message)
  stopAgent = startFakeAgent(engine.store)
}
const past = computed(() => [{ heading: 'Earlier conversations', items: earlier.value.map((one) => ({ label: one.title, run: () => change(one.messages) })) }])
const own: Record<string, (parameters: { id: string }) => void> = {
  cancelAnswer() {
    const { conversation } = engine.store.tables
    if (!stopAgent() && conversation.at(-1)?.role === 'user') engine.store.insert('conversation', { id: `stopped-${Date.now()}`, role: 'agent', text: 'Stopped.', createdAt: new Date().toISOString() })
    stopAgent = startFakeAgent(engine.store)
  },
  newConversation: () => change([]),
  retryAnswer({ id }) {
    const { conversation } = engine.store.tables
    const question = conversation[conversation.findIndex((message) => message.id === id) - 1]
    stopAgent()
    engine.store.remove('conversation', id)
    stopAgent = startFakeAgent(engine.store, { again: question?.id })
  },
}
/** What went along with which question; in an application the message has it. */
const went = shallowReactive(new Map<string, readonly ComposerChip[]>())
const real = pair.value.connection
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function answer(target: MutationTarget<any, any, unknown>, parameters: any, body: any): Promise<unknown> {
  if (parameters?.id === 'asks') return new Promise<void>((resolve) => setTimeout(() => { asks.value = { ...pending, status: body.confirm ? 'approved' : 'declined', by: 'Mirela Tănase', decidedAt: new Date().toISOString() }; resolve() }, 400))
  const act = own[target.name]
  if (!act) {
    const along = about.value.filter((chip) => body?.about?.includes(chip.id))
    const answered = await real.call(target, parameters, body)
    if (along.length > 0) went.set((answered as Message).id, along)
    return answered
  }
  await new Promise((resolve) => setTimeout(resolve, 200))
  return act(parameters)
}
const Served = defineComponent({
  setup(_, { slots }) {
    provide(livePairKey, shallowRef<LivePair>({ ...pair.value, connection: new Proxy(real, { get: (target, key) => (key === 'call' ? answer : Reflect.get(target, key)) }) as LiveConnection }))
    return () => slots['default']?.()
  },
})

// An empty thread needs a server of its own.
const fresh = createFakeEngine(starter)
fresh.store.tables.conversation.splice(0)
const stopFresh = startFakeAgent(fresh.store)
const freshPair = createLivePair({ identity: () => 'demo:grace', client: { baseURL: '/api/v1', fetch: fresh.fetch }, connection: { url: 'ws://fake/api/v1/socket', WebSocket: fresh.WebSocket } })
const FirstVisit = defineComponent({
  setup(_, { slots }) {
    provide(livePairKey, shallowRef(freshPair))
    return () => slots['default']?.()
  },
})
onBeforeUnmount(() => {
  stopFresh()
  freshPair.end()
})
const questions = ['Which orders are overdue?', 'Who is on hold, and what did they order last?', 'Compare the last month with the one before']

// The page beside the dock.
const router = useRouter()
const route = useRoute()
const nav: NavItem[] = [{ label: 'Customers', icon: 'users', to: { path: demoPath } }, { label: 'Orders', icon: 'package', to: { path: demoPath, query: { status: 'open' } } }]
const open = ref(true)
const dock = ref<{ focus(): void } | null>(null)
const running = ref(false)
const mode = ref<AgentMode>('chat')
const search = ref('')
const note = ref('')
const rows = useLiveList(live.customers, { limit: 200 })
/** The links of the answers lead to three views of the page: customers, the open orders, one order. */
const status = ref<Customer['status'] | undefined>('active')
const statuses = { active: 'active', onHold: 'on hold', churned: 'gone' }
watch(() => route.query['status'], (asked) => { status.value = asked === 'on-hold' ? 'onHold' : 'active' }, { immediate: true })
const orders = useLiveList(live.orders, { filter: { where: { field: 'status', op: 'eq', value: 'open' } }, sort: ['dueAt'], limit: 200 })
const order = computed(() => orders.items.value.find(({ number }) => number === route.query['order']))
const money = (amount: number) => formatCurrency(amount, 'en', 'EUR')
const customers = computed(() => rows.items.value.filter((customer) => (!status.value || customer.status === status.value) && customer.name.toLowerCase().includes(search.value.toLowerCase())).slice(0, 7))
const about = ref<readonly ComposerChip[]>([])
/** On a phone the dock lies over the page a link leads to; a plan leaves a strip of it by itself. */
function go(path: string): void {
  void router.push(path)
  if (!running.value && matchMedia('(width < 40rem)').matches) open.value = false
}
async function askAbout(customer: Customer): Promise<void> {
  about.value = [{ id: customer.id, label: customer.name, icon: 'users' }]
  open.value = true
  await nextTick()
  dock.value?.focus()
}
/** An application uploads them first and shows how far it is (Composer). */
function addFiles(files: File[]): void {
  about.value = [...about.value, ...files.map((file) => ({ id: file.name, label: file.name, icon: 'file-text' as const }))]
}
const commands: ComposerTrigger[] = [{ sign: '/', label: 'Commands', first: true, options: [...questions, 'Where is the filter?', 'Create a customer Kiosk am Nordpark', 'Delete customer Bar Centrale'].map((label) => ({ value: label, label, icon: 'command' as const, insert: label })) }]

// What an answer can hold; in an application the pushes bring it.
const at = new Date(Date.now() - 120_000).toISOString()
const said = (id: string, text: string, more: Partial<ChatMessage> = {}): ChatMessage => ({ id, role: 'agent', text, createdAt: at, endedAt: new Date(Date.parse(at) + 65_000).toISOString(), ...more })
const steps: AgentStep[] = [
  { id: '1', label: 'Searched customers for "Bar Centrale"', status: 'done', detail: '1 found' },
  { id: '2', doing: 'Reading the open orders of Bar Centrale', label: 'Read the open orders of Bar Centrale', status: 'running' },
]
const ended: AgentStep[] = [steps[0]!, { id: '2', label: 'Asked billing for the open amount', status: 'failed', detail: 'No answer after 10 s' }]
const pending: AgentApproval = {
  status: 'pending',
  writes: [
    { title: 'Set the delivery address of Bar Centrale', details: [{ label: 'Street', value: 'Via San Lorenzo 41' }, { label: 'City', value: '16121 Genova' }, { label: 'Note', value: 'Through the yard gate, weekdays from 07:00 to 15:30' }] },
    { title: 'Delete order SO-10300', details: [{ label: 'Total', value: '1,184.50 EUR' }], danger: true },
  ],
}
const asks = ref<AgentApproval>(pending)
const approved: AgentApproval = { status: 'approved', by: 'Mirela Tănase', decidedAt: at, writes: [pending.writes[1]!], error: 'Order SO-10300 has been shipped and cannot be deleted.' }
/** Pressed, it goes through. */
const broken = ref<Partial<ChatMessage>>({ error: 'The connection to the model was lost.' })
const trying = ref(false)
function again(): void {
  trying.value = true
  setTimeout(() => {
    trying.value = false
    broken.value = { text: 'There are **three** open orders of Bar Centrale, the oldest since October.' }
  }, 900)
}
const plan = replyTo('create a customer Kiosk am Nordpark').plan!
const first = 'I look for Kiosk am Nordpark first, so that we do not add it twice.'
</script>

<template>
  <section>
    <h2>Beside the page, in the shell</h2>
    <div class="frame"><div class="screen"><Served>
      <AppShell :title="company.name" :nav="nav" :dock-collapsed="running">
        <template #actions><Button variant="ghost" data-agent-open :aria-expanded="open" @click="open = !open"><template #icon><Icon name="bot" /></template>Assistant</Button></template>
        <Page v-if="route.query['order']" data-page="demo.order">
          <PageHeader :title="String(route.query['order'])" :subtitle="order?.customerName" :back="{ path: demoPath, query: { status: 'open' } }" back-label="Open orders" />
          <dl v-if="order" class="facts">
            <div><dt>Due</dt><dd>{{ order.dueAt && formatDate(order.dueAt, 'en') }}<Badge v-if="order.late" variant="danger">Late</Badge></dd></div>
            <div><dt>Net</dt><dd>{{ money(order.total) }}</dd></div>
            <div><dt>With VAT</dt><dd>{{ money(order.total + order.vat) }}</dd></div>
          </dl>
        </Page>
        <Page v-else-if="route.query['status'] === 'open'" data-page="demo.orders">
          <PageHeader title="Open orders" :subtitle="`${orders.items.value.length} are not paid yet, the oldest first`" />
          <ul class="list">
            <li v-for="one in orders.items.value.slice(0, 8)" :key="one.id"><span><RouterLink :to="{ path: demoPath, query: { status: 'open', order: one.number } }">{{ one.number }}</RouterLink>, {{ one.customerName }}</span><span class="end">{{ money(one.total) }}</span></li>
          </ul>
        </Page>
        <Page v-else data-page="demo.customers">
          <PageHeader title="Customers">
            <template #actions><Button variant="primary" data-action="createCustomer" @click="note = `The form for ${search || 'a new customer'} would open`">New customer</Button></template>
          </PageHeader>
          <div class="toolbar">
            <Input v-model="search" type="search" name="search" aria-label="Search customers" placeholder="Search customers" />
            <Button data-action="filter" :aria-pressed="status !== undefined" @click="status = status ? undefined : 'active'"><template #icon><Icon name="funnel" /></template>Filter</Button>
          </div>
          <div><Badge data-facet="status" variant="accent">Status is {{ status ? statuses[status] : 'any' }}</Badge></div>
          <p v-if="note" role="status">{{ note }}</p>
          <ul class="list">
            <li v-for="customer in customers" :key="customer.id"><span>{{ customer.name }}</span><Button size="sm" variant="ghost" @click="askAbout(customer)">Ask about it</Button></li>
            <li v-if="customers.length === 0">{{ search ? `No customer matches "${search}"` : 'No customer has this status' }}</li>
          </ul>
        </Page>
        <template v-if="open" #dock>
          <AgentDock
            ref="dock" v-model:mode="mode" v-model:about="about" :conversation="live.conversation" :send="calls.sendMessage" :cancel="cancelAnswer" :retry="retryAnswer" :renew="newConversation" :suggestions="questions" :triggers="commands" attach
            :plan-of="planOf" :steps-of="(message) => message.steps" :sources-of="sourcesOf" :about-of="(message) => went.get(message.id)" :replies-of="repliesOf" :approval-of="(message) => message.approval" :decide="calls.decideWrites"
            @navigate="go" @running="running = $event" @close="open = false" @files="addFiles"
          >
            <template v-if="earlier.length > 0" #head>
              <Menu :items="past" align="end">
                <template #trigger="{ toggle, expanded }"><Button size="sm" variant="ghost" label="Earlier conversations" v-bind="expanded" @click="toggle"><template #icon><Icon name="history" /></template></Button></template>
              </Menu>
            </template>
          </AgentDock>
        </template>
      </AppShell>
    </Served></div></div>
  </section>

  <section>
    <h2>What an answer can hold</h2>
    <Served><div class="states" data-agent-ui>
      <div><h3>The agent works</h3><AgentAnswer :message="said('works', '', { streaming: true, createdAt: at })" :steps="steps" /></div>
      <div><h3>A step failed</h3><AgentAnswer :message="said('step', 'Bar Centrale has one open order. I could not read what is still to be paid.')" :steps="ended" /></div>
      <div><h3>The answer broke off</h3><AgentAnswer :message="said('failed', 'There are **three** open', broken)" newest retry="retryAnswer" :retrying="trying" @retry="again" /></div>
      <div><h3>Two writes wait for a yes</h3><AgentAnswer :message="said('asks', 'I would change two things.')" :approval="asks" :decide="calls.decideWrites" /></div>
      <div><h3>Approved, and it did not work</h3><AgentAnswer :message="said('approved', 'I would delete the order.')" :approval="approved" /></div>
      <div><h3>Declined</h3><AgentAnswer :message="said('declined', 'I would change two things.')" :approval="{ ...pending, status: 'declined', decidedAt: at }" /></div>
      <div><h3>It works on the page</h3><AgentAnswer :message="said('drives', first)" :plan="plan" :run="{ id: 'drives', plan, way: 'do', index: 1, state: 'running' }" /></div>
      <div><h3>It waits for you</h3><AgentAnswer :message="said('asks-you', first)" :plan="plan" :run="{ id: 'asks-you', plan, way: 'do', index: 2, state: 'running', asks: true }" /></div>
      <div><h3>Somebody took over</h3><AgentAnswer :message="said('stopped', first)" :plan="plan" :run="{ id: 'stopped', plan, way: 'do', index: 1, state: 'stopped' }" /></div>
      <div><h3>A step did not go through</h3><AgentAnswer :message="said('broke', first)" :plan="plan" :run="{ id: 'broke', plan, way: 'do', index: 2, state: 'failed', why: 'The assistant could not find the next step on this page.' }" /></div>
      <div><h3>All of it is done</h3><AgentAnswer :message="said('done', first)" :plan="plan" :run="{ id: 'done', plan, way: 'do', index: 2, state: 'done' }" /></div>
    </div></Served>
  </section>

  <section>
    <h2>The first question</h2>
    <div class="first">
      <FirstVisit><AgentDock :conversation="live.conversation" :send="calls.sendMessage" :steps-of="(message) => message.steps" :sources-of="sourcesOf" :replies-of="repliesOf" :suggestions="questions" @navigate="router.push($event)" /></FirstVisit>
    </div>
  </section>
</template>

<style scoped>
.frame { --ui-shell-h: 38rem; height: 38rem; contain: layout paint; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); }
.screen { height: 100%; overflow: auto; }
.toolbar { display: flex; gap: var(--ui-space-2); }
.toolbar > :first-child { flex: 1; min-width: 0; }
.list { margin: 0; padding: 0; font-size: var(--ui-text-sm); list-style: none; }
.list > li { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-3); min-height: var(--ui-control-h); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.end { font-variant-numeric: tabular-nums; }
.facts { display: grid; gap: var(--ui-space-2); margin: 0; font-size: var(--ui-text-sm); }
.facts > div { display: grid; grid-template-columns: 6rem minmax(0, 1fr); align-items: center; }
.facts dt { color: var(--ui-muted); }
.facts dd { display: flex; align-items: center; gap: var(--ui-space-2); margin: 0; }
.states { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 19rem), 1fr)); gap: var(--ui-space-8) var(--ui-space-6); }
.states h3 { margin-block-end: var(--ui-space-2); font-size: var(--ui-text-sm); color: var(--ui-muted); font-weight: var(--ui-weight-medium); }
.first { width: min(100%, 24rem); height: 26rem; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: hidden; }
</style>
