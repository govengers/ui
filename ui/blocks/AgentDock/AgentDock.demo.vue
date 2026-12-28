<script setup lang="ts">
import { computed, defineComponent, onBeforeUnmount, provide, ref, shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import { createLivePair, mutation, uuidv7, type LiveConnection, type LivePair, type MutationTarget, type NoParameters } from '@/api/runtime'
import { livePairKey, useLiveList } from '@/api/vue'
import { calls, live } from '@/fake/api'
import { planOf, seedExchange, startFakeAgent } from '@/fake/agent'
import { createFakeEngine } from '@/fake/engine'
import { starter } from '@/fake/starter'
import { engine, pair } from '@/fake/live'
import AppShell, { type NavItem } from '../../AppShell/AppShell.vue'
import Badge from '../../Badge/Badge.vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import Input from '../../Input/Input.vue'
import Page from '../../Page/Page.vue'
import PageHeader from '../../PageHeader/PageHeader.vue'
import AgentDock from './AgentDock.vue'
import AgentMessage from './AgentMessage.vue'
import type { AgentApproval } from './approval'
import type { AgentMode, ChatMessage } from './dock'
import type { AgentStep } from './steps'

// The scripted agent answers here; one exchange is seeded so the dock opens on a conversation.
seedExchange(engine.store)
let stopAgent = startFakeAgent(engine.store)

// A long answer streams in steps, as a real agent's pushes do (D26): the browser check of D98.
const answerText = Array.from({ length: 12 }, (_, step) => `Step ${step + 1}: open the customer list, narrow it with the search field and the status filter, then check the rows before you change anything. Every change shows up for everyone at once.`).join('\n\n')
const streamId = ref<string>()
let streamTimer: ReturnType<typeof setInterval> | undefined

function streamAnswer() {
  const id = uuidv7()
  engine.store.insert('conversation', { id, role: 'agent', text: '', createdAt: new Date().toISOString(), streaming: true })
  streamInto(id, answerText)
}

function streamInto(id: string, text: string) {
  const words = text.split(' ')
  let shown = 0
  streamId.value = id
  streamTimer = setInterval(() => {
    shown += 3
    if (shown < words.length) engine.store.update('conversation', id, { text: words.slice(0, shown).join(' ') })
    else endStream(text)
  }, 120)
}

function endStream(text?: string) {
  clearInterval(streamTimer)
  const id = streamId.value
  streamId.value = undefined
  const end = { text: text ?? engine.store.tables.conversation.find(message => message.id === id)?.text ?? '', streaming: false }
  if (id !== undefined) engine.store.update('conversation', id, end)
}

// Demo only: the fake api has no call that stops or repeats an answer, so the connection handed to
// the dock answers cancelAnswer here (ends the stream, or drops the scripted agent's pending reply)
// and retryAnswer (streams into the failed message); every other call goes to the fake engine.
const cancelAnswer = mutation<NoParameters, undefined, unknown>({ name: 'cancelAnswer', method: 'POST', path: '/conversation/cancel', pathParameters: [], body: false, content: false })
const retryAnswer = mutation<{ id: string }, undefined, unknown>({ name: 'retryAnswer', method: 'POST', path: '/conversation/{id}/retry', pathParameters: ['id'], body: false, content: false })
const real = pair.value.connection
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function answer(target: MutationTarget<any, any, unknown>, parameters: any, body: any): Promise<unknown> {
  if (target.name !== cancelAnswer.name && target.name !== retryAnswer.name) return real.call(target, parameters, body)
  await new Promise(resolve => setTimeout(resolve, 150))
  if (target.name === retryAnswer.name) {
    engine.store.update('conversation', parameters.id, { text: '', error: '', streaming: true })
    streamId.value = parameters.id
    streamTimer = setTimeout(() => streamInto(parameters.id, 'There are **three** open orders. [Open the list](/ui/blocks/AgentDock?status=open) to see them.'), 800)
    return undefined
  }
  if (streamId.value !== undefined) return endStream()
  const ended = stopAgent()
  stopAgent = startFakeAgent(engine.store)
  if (!ended) engine.store.insert('conversation', { id: uuidv7(), role: 'agent', text: 'Stopped.', createdAt: new Date().toISOString() })
  return undefined
}
const connection = new Proxy(real, { get: (target, key) => (key === 'call' ? answer : Reflect.get(target, key)) }) as LiveConnection
provide(livePairKey, shallowRef<LivePair>({ ...pair.value, connection }))
onBeforeUnmount(() => {
  stopAgent()
  endStream()
})

// The states of one message, side by side; in an app the pushes bring them.
const at = new Date(Date.now() - 120_000).toISOString()
const said = (text: string, more: Partial<ChatMessage> = {}): ChatMessage => ({ id: uuidv7(), role: 'agent', text, createdAt: at, ...more })
const steps: AgentStep[] = [
  { id: '1', label: 'Searched customers for "Initech"', status: 'done', detail: '1 found' },
  { id: '2', label: 'Reading the open orders of Initech', status: 'running' },
]
const ended: AgentStep[] = [steps[0]!, { id: '2', label: 'Asked billing for the open amount', status: 'failed', detail: 'No answer after 10 s' }]
/** Fails a moment after load, as a push does it, so the steps open by themselves. */
const failing = ref<AgentStep[]>(steps)
const failTimer = setTimeout(() => { failing.value = ended }, 50)
onBeforeUnmount(() => clearTimeout(failTimer))
const pending: AgentApproval = {
  status: 'pending',
  writes: [
    { title: 'Set the address of Initech', details: [{ label: 'Street', value: 'Hauptstraße 1' }, { label: 'City', value: '60311 Frankfurt' }, { label: 'Note', value: 'Deliveries only through the yard gate, weekdays from 07:00 to 15:30' }] },
    { title: 'Delete order SO-10300', details: [{ label: 'Total', value: '1,200.00 EUR' }], danger: true },
  ],
}
const approved: AgentApproval = { status: 'approved', by: 'Ada Lovelace', decidedAt: at, writes: [pending.writes[1]!], error: 'Order SO-10300 is already shipped and cannot be deleted.' }
const table = 'Two orders are **open**:\n\n| Order | Total |\n|---|---|\n| [SO-10300](/ui/blocks/AgentDock?order=SO-10300) | 1,200 EUR |\n| [SO-10271](/ui/blocks/AgentDock?order=SO-10271) | 310 EUR |\n\nFilter by `status is open` to see them, or go to\n\n- [The open orders](/ui/blocks/AgentDock?status=open)\n- [Their customer](/ui/blocks/AgentDock?customer=initech)'

// An empty thread needs a server of its own; its agent answers like the one above.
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
const questions = ['Where is the filter?', 'Which customers are on hold, and what did they order last?', 'How do I switch to dark mode?']

const router = useRouter()
const nav: NavItem[] = [
  { label: 'Customers', icon: 'users', to: { path: '/ui/blocks/AgentDock' } },
  { label: 'Orders', icon: 'list', to: { path: '/' } },
  { label: 'Settings', icon: 'settings', to: { path: '/' } },
]
const open = ref(true)
const running = ref(false)
const mode = ref<AgentMode>('chat')
const search = ref('')
const onlyActive = ref(true)
const note = ref('')
const rows = useLiveList(live.customers, { limit: 200 })
const customers = computed(() => rows.items.value
  .filter(customer => (!onlyActive.value || customer.status === 'active') && customer.name.toLowerCase().includes(search.value.toLowerCase()))
  .slice(0, 5))
</script>

<template>
  <section>
    <h2>In the shell's dock slot (ask "create a customer Initech", "where is the filter", "dark mode", "who is on hold", "delete customer Summit Energy", "fail once")</h2>
    <p class="stream"><Button :disabled="streamId !== undefined" @click="streamAnswer">Stream a long answer</Button> Scroll the thread up while it streams: it stays put and offers Jump to latest. Stop ends the answer.</p>
    <div class="frame">
      <AppShell title="Acme Console" :nav="nav" :dock-collapsed="running">
        <template #actions>
          <Button v-if="!open" variant="ghost" @click="open = true"><template #icon><Icon name="bot" /></template>Assistant</Button>
        </template>
        <Page data-page="demo.customers">
          <PageHeader title="Customers">
            <template #actions><Button variant="primary" data-action="createCustomer" @click="note = `The new-customer form would open for ${search || 'a new customer'}`">New customer</Button></template>
          </PageHeader>
          <div class="toolbar">
            <Input v-model="search" type="search" name="search" aria-label="Search customers" placeholder="Search customers" />
            <Button data-action="filter" :aria-pressed="onlyActive" @click="onlyActive = !onlyActive"><template #icon><Icon name="funnel" /></template>Filter</Button>
          </div>
          <div><Badge data-facet="status" variant="accent" pill>Status is {{ onlyActive ? 'active' : 'any' }}</Badge></div>
          <p v-if="note" role="status">{{ note }}</p>
          <ul class="list">
            <li v-for="customer in customers" :key="customer.id">{{ customer.name }}</li>
            <li v-if="customers.length === 0" class="empty">No customer matches "{{ search }}"</li>
          </ul>
        </Page>
        <template v-if="open" #dock>
          <AgentDock v-model:mode="mode" :conversation="live.conversation" :send="calls.sendMessage" :cancel="cancelAnswer" :retry="retryAnswer" :plan-of="planOf" :steps-of="message => message.steps" :approval-of="message => message.approval" :decide="calls.decideWrites" @navigate="router.push($event)" @running="running = $event" @close="open = false" />
        </template>
      </AppShell>
    </div>
  </section>
  <section>
    <h2>A first visit: starter questions in an empty thread</h2>
    <div class="first">
      <FirstVisit><AgentDock :conversation="live.conversation" :send="calls.sendMessage" :steps-of="message => message.steps" :suggestions="questions" @navigate="router.push($event)" /></FirstVisit>
    </div>
  </section>
  <section>
    <h2>The states of a message</h2>
    <div class="states" data-agent-ui>
      <div><h3>Markdown and links</h3><AgentMessage :message="said(table)" mode="chat" @navigate="router.push($event)" /></div>
      <div><h3>Working</h3><AgentMessage :message="said('', { streaming: true })" :steps="steps" mode="chat" /></div>
      <div><h3>A step failed</h3><AgentMessage :message="said('Initech has one order; I could not read its open amount.')" :steps="failing" mode="chat" /></div>
      <div><h3>The run failed</h3><AgentMessage :message="said('There are **three** open', { error: 'The model did not answer in time.' })" mode="chat" retry="retryAnswer" /></div>
      <div><h3>Writes wait for the user</h3><AgentMessage :message="said('I would change two things.')" :approval="pending" :decide="calls.decideWrites" mode="chat" /></div>
      <div><h3>Approved, and one failed</h3><AgentMessage :message="said('I would delete the order.')" :approval="approved" mode="chat" /></div>
      <div><h3>Declined</h3><AgentMessage :message="said('I would change two things.')" :approval="{ ...pending, status: 'declined', decidedAt: at }" mode="chat" /></div>
    </div>
  </section>
</template>

<style scoped>
.frame { border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: hidden; height: 40rem; }
.frame :deep(.ui-app-shell) { min-height: 100%; height: 100%; }
.frame :deep(.ui-app-shell__nav), .frame :deep(.ui-app-shell__top), .frame :deep(.ui-app-shell__dock) { position: static; height: auto; min-height: 0; }
/* Where the shell lays the dock over the page, it does so over the frame, not the demo page. */
@media (max-width: 64rem) {
  .frame { position: relative; }
  .frame :deep(.ui-app-shell__dock) { position: absolute; }
}
.stream { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); margin-bottom: var(--ui-space-3); font-size: var(--ui-text-sm); color: var(--ui-muted); }
.first { width: min(100%, var(--ui-dock-w)); height: 24rem; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: hidden; }
.states { display: grid; grid-template-columns: repeat(auto-fill, minmax(18rem, 1fr)); gap: var(--ui-space-6); }
.states h3 { margin-bottom: var(--ui-space-2); font-size: var(--ui-text-sm); color: var(--ui-muted); }
.toolbar { display: flex; gap: var(--ui-space-2); }
.toolbar > :first-child { flex: 1; }
.list { margin: 0; padding-left: var(--ui-space-5); font-size: var(--ui-text-sm); }
.empty { color: var(--ui-muted); }
</style>
