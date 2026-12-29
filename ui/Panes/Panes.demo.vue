<script setup lang="ts">
import { computed, reactive, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import AppShell, { type NavEntry } from '../AppShell/AppShell.vue'
import Badge from '../Badge/Badge.vue'
import Button from '../Button/Button.vue'
import DescriptionList from '../DescriptionList/DescriptionList.vue'
import EmptyState from '../EmptyState/EmptyState.vue'
import Icon from '../Icon/Icon.vue'
import ItemList, { type ItemGroup, type ListItem } from '../ItemList/ItemList.vue'
import Menu, { type MenuEntry } from '../Menu/Menu.vue'
import Page from '../Page/Page.vue'
import PageHeader from '../PageHeader/PageHeader.vue'
import Toast from '../Toast/Toast.vue'
import Composer from '../blocks/Composer/Composer.vue'
import MessageList from '../blocks/MessageList/MessageList.vue'
import type { ListMessage } from '../blocks/MessageList/rows'
import { formatCurrency } from '../format'
import { provideUndo } from '../undo'
import PaneFoot from './PaneFoot.vue'
import PaneHead from './PaneHead.vue'
import Panes, { type PaneName, type Room } from './Panes.vue'

const { locale } = useI18n()
const { change } = provideUndo()
const money = (value: number): string => formatCurrency(value, locale.value, 'EUR')

// A bicycle workshop on a Tuesday.
interface Job extends ListItem { group: 'stand' | 'parts' | 'ready'; who: string; tell: string; bike: string; came: string; said: string; work: [what: string, price: number][]; phone: string; frame: string; bought: string; before: [when: string, what: string][] }
const jobs = ref<Job[]>([
  { id: '2041', group: 'stand', who: 'Hanna Reuter', tell: 'Hanna', bike: 'Touring bike', title: 'Hanna Reuter', end: '16:00', text: 'Touring bike, the gears slip', came: 'Monday', said: 'The chain jumps when I start at the lights, mostly on the small gear. I leave for the coast on Thursday, so I would like to take it for a ride on Wednesday.', work: [['Chain, 11-speed', 34.9], ['Cassette 11-34', 52], ['Fit chain and cassette, 40 min', 48], ['Adjust the gears, 15 min', 18]], phone: '0163 555 0142', frame: 'WTU 218 K 04417', bought: 'here, April 2023', before: [['11 Mar 2026', 'Yearly service'], ['2 Sep 2025', 'New rear tyre, 28 inches'], ['14 Mar 2025', 'Yearly service']] },
  { id: '2043', group: 'stand', who: 'Luis Andrade', tell: 'Luis', bike: 'Cargo bike', title: 'Luis Andrade', end: '18:00', text: 'Cargo bike, front brake without bite', came: 'this morning', said: 'The lever goes down to the grip. Two children sit in the box, so please look at the rear brake as well.', work: [['Bleed the front brake, 30 min', 36], ['Brake pads, 1 pair', 22.5]], phone: '0171 555 0186', frame: 'CB 7 0092 116', bought: 'elsewhere, 2022', before: [['19 Aug 2026', 'Spoke in the rear wheel']] },
  { id: '2038', group: 'stand', who: 'Kindergarten at the park', tell: 'the kindergarten', bike: 'Two scooters', title: 'Kindergarten at the park', end: 'Wed', text: 'Two scooters, flat tyres', came: 'Monday', said: 'Both rear tyres. If the third scooter in the shed is worth it, tell me what it would cost.', work: [['Tube, 12 inches, 2 pieces', 13.8], ['Change two tubes, 20 min', 24]], phone: '030 555 0117', frame: 'none', bought: 'elsewhere', before: [] },
  { id: '2036', group: 'parts', who: 'Mira Osei', tell: 'Mira', bike: 'E-bike', title: 'Mira Osei', end: 'Thu', text: 'E-bike, the display stays dark', note: 'due today', tone: 'warning', came: 'Friday', said: 'It went dark in the rain and came back once at home. The motor still helps.', work: [['Display with holder', 118], ['Fit and pair the display, 25 min', 30]], phone: '0152 555 0163', frame: 'EB 44 2107 K', bought: 'here, June 2024', before: [['6 Jun 2026', 'Yearly service'], ['17 Jan 2026', 'Update of the motor']] },
  { id: '2033', group: 'ready', who: 'Tom Hallström', tell: 'Tom', bike: 'Road bike', title: 'Tom Hallström', end: 'Fri', text: 'Road bike, yearly service', came: 'last Wednesday', said: 'Only the service, please. The bar tape is new, leave it on.', work: [['Yearly service', 89], ['Brake cable, rear', 6.5]], phone: '0160 555 0129', frame: 'RR 58 11904', bought: 'here, May 2021', before: [['3 May 2026', 'New bar tape'], ['28 Nov 2025', 'Yearly service']] },
])
const groupNames = { stand: 'In the stand', parts: 'Waiting for parts', ready: 'To be collected' }
const groupsOf = (list: readonly Job[]): ItemGroup<Job>[] => (['stand', 'parts', 'ready'] as const).map((id) => ({ id, label: groupNames[id], items: list.filter(({ group }) => group === id) }))
const groups = computed(() => groupsOf(jobs.value))
/** On a phone nothing else says whose it is. */
const lineOf = ({ id, who, came }: Job, room: Room): string => (room === 'narrow' ? `${who}, job ${id}` : `Job ${id}, since ${came}`)
const total = ({ work }: Job): number => work.reduce((sum, [, price]) => sum + price, 0)

const desk = reactive<{ pane: PaneName; chosen: string | null }>({ pane: 'list', chosen: '2041' })
const frames = reactive<{ width: string; pane: PaneName; chosen: string }[]>([{ width: '50rem', pane: 'side', chosen: '2033' }, { width: '24.375rem', pane: 'list', chosen: '2043' }])
const jobOf = (id: string): Job => jobs.value.find((each) => each.id === id)!
const job = computed(() => jobs.value.find((each) => each.id === desk.chosen))
const list = useTemplateRef<{ next: () => void }>('list')
const put = (now: Job): void => { jobs.value = jobs.value.map((each) => (each.id === now.id ? now : each)) }
/** The next one opens first, so what stands beside the list never empties. */
function ready(): void {
  const was = job.value!
  list.value?.next()
  void change({ text: `${was.who} knows: the ${was.bike.toLowerCase()} is ready`, do: () => put({ ...was, group: 'ready', end: 'now', note: undefined }), undo: () => put(was) })
}
const usual: Job['work'] = [['Wash and grease, 20 min', 24], ['New bell', 9.5], ['Lights, look and adjust', 12]]
const more = (was: Job): MenuEntry[] => usual.map(([what, price]) => ({
  label: what, detail: money(price), action: 'addWork', disabled: was.work.some(([each]) => each === what), hint: was.work.some(([each]) => each === what) ? 'Stands on the job already' : undefined,
  run: () => void change({ text: `${what} added for ${was.who}`, do: () => put({ ...was, work: [...was.work, [what, price]] }), undo: () => put(was) }),
}))
const only = ref(false)
const listed = computed(() => (only.value ? groupsOf(jobs.value.filter(({ end, note }) => end?.includes(':') || note === 'due today')) : groups.value))
/** One that is not in the list any more does not stay open beside it, or it would be told that it is ready. */
function filter(): void {
  only.value = !only.value
  const shown = listed.value.flatMap(({ items }) => items)
  if (!shown.some(({ id }) => id === desk.chosen)) desk.chosen = shown[0]?.id ?? null
}
function showAll(): void {
  only.value = false
  desk.chosen = jobs.value[0]!.id
}

// Where the text needs the room, the list lies over it.
const chapters = [
  { id: 'c1', title: 'Before you begin', text: 'Lay the parts out in the order of the drawing on page 2. Count the screws: 8 long ones and 12 short ones. The bag has one more of each. You need a screwdriver and an Allen key of 4 mm, which is in the bag, and a second person from the step with the back panel on.' },
  { id: 'c2', title: 'The frame', text: 'Put the two sides on their long edge, on the carton so that the floor stays whole. Join them with the crossbars, and turn the long screws only until they hold. Tighten them when all four sit, one after the other across, or the frame gets a twist that shows in the doors later.' },
  { id: 'c3', title: 'The shelves', text: 'Each shelf lies on four pins. The one with the metal edge goes into the middle and holds the frame together: do not leave it out, even if you want one tall compartment. A shelf carries 25 kg when the load is spread, 15 kg when it stands in the middle.' },
  { id: 'c4', title: 'The doors', text: 'Clip the hinges in from the top down. The upper screw moves the door to the side, the lower one to the front. Set the left door first, then the right one after it, until the gap between them is as wide above as it is below.' },
  { id: 'c5', title: 'To the wall', text: 'The angle at the top belongs to every wall, however firmly the cupboard stands without it. Which plug it takes depends on the wall; none is in the bag.' },
]
const chapter = ref('c2')
const reading = ref<PaneName>('main')
const text = computed(() => chapters.find(({ id }) => id === chapter.value)!)

// A thread that is open or not.
const people: Record<string, string> = { amira: 'Amira Haddad', joris: 'Joris Vandam', me: 'You' }
const note = (id: string, from: string, at: string, text: string): ListMessage => ({ id, from, at, text })
const clauses = ref<{ id: string; text: string; notes: ListMessage[] }[]>([
  { id: 'p1', text: 'The lease begins on 1 February 2027 and runs for five years. It goes on for another year unless one side ends it six months before.', notes: [] },
  { id: 'p2', text: 'The rent is 1,480.00 EUR a month, due on the third working day. Heating and water are paid in advance with 210.00 EUR a month and settled once a year.', notes: [note('n1', 'amira', '2026-12-15T09:20', 'Is the advance enough? The last tenant paid 265.00 EUR.'), note('n2', 'joris', '2026-12-15T09:48', 'The landlord says the boiler was changed in May. I have asked for the bill of this year.')] },
  { id: 'p3', text: 'The tenant may change the shop front with the written consent of the landlord, who may refuse it only for a reason that weighs.', notes: [note('n3', 'joris', '2026-12-11T16:05', 'Good for us. Keep the last half of the sentence.')] },
])
const clause = ref<string | undefined>('p2')
const place = ref<PaneName>('main')
const thread = computed(() => clauses.value.find(({ id }) => id === clause.value))
/** To the clause it was written about, whichever is open when it goes out. */
function send(id: string, { text }: { text: string }): void {
  const about = clauses.value.find((each) => each.id === id)!
  about.notes = [...about.notes, note(`${id}-mine-${about.notes.length}`, 'me', new Date().toISOString(), text)]
}

// The areas change the address of this page only.
const nav: NavEntry[] = [{ label: 'Jobs', icon: 'wrench', count: 5, to: { query: { area: 'jobs' } } }, { label: 'Customers', icon: 'users', to: { query: { area: 'customers' } } }, { label: 'Stock', icon: 'package', to: { query: { area: 'stock' } } }, { label: 'Settings', icon: 'settings', to: { query: {} } }]
const pages = ref<PaneName>('list')
const area = ref('general')
const prices: [what: string, price: number][] = [['Yearly service', 89], ['Change a tube', 12], ['Bleed a brake', 36], ['Adjust the gears', 18], ['True a wheel', 28]]
const texts = [{ key: 'in', label: 'When it is taken in', value: 'Your bicycle is with us. We call before we do more than was agreed.' }, { key: 'part', label: 'When a part is missing', value: 'We are waiting for a part and write as soon as it is here.' }, { key: 'ready', label: 'When it is ready', value: 'Your bicycle is ready. We are here until 18:30.' }]
const areas = [{ id: 'general', title: 'Opening hours', text: 'Tuesday to Saturday' }, { id: 'prices', title: 'Prices', text: `${prices.length} kinds of work` }, { id: 'texts', title: 'Messages to customers', text: `${texts.length} texts` }]
const open = computed(() => areas.find(({ id }) => id === area.value)!)
const facts = computed(() => ({
  general: [{ key: 'week', label: 'Tuesday to Friday', value: '9:00 to 18:30' }, { key: 'sat', label: 'Saturday', value: '10:00 to 14:00' }, { key: 'closed', label: 'Closed', value: '24 December to 3 January' }],
  prices: prices.map(([label, price]) => ({ key: label, label, value: money(price) })),
  texts,
})[area.value] ?? [])
</script>

<template>
  <section>
    <h2>Jobs, the one that is open, and whose bicycle it is</h2>
    <div class="frame">
      <Panes v-model="desk.pane" :list="{ label: 'Jobs', folds: true }" :main="{ label: 'Job', of: desk.chosen ?? '' }" :side="{ label: 'Customer', size: 19, folds: true }" remember="ui-demo.panes">
        <template #list>
          <PaneHead title="Jobs" :count="listed.flatMap(({ items }) => items).length"><template #actions><Button variant="ghost" label="Only what is due today" :aria-pressed="only" @click="filter"><template #icon><Icon name="calendar" /></template></Button></template></PaneHead>
          <ItemList ref="list" v-model="desk.chosen" label="Jobs" :groups="listed" :of="only ? 'today' : 'all'" @open="desk.pane = 'main'"><template #empty><p>Nothing more is due today.</p></template></ItemList>
        </template>
        <template v-if="job" #main="{ room }">
          <PaneHead :title="job.bike" :subtitle="lineOf(job, room)"><template #actions><Badge v-if="job.group === 'ready'" tone="success">Ready</Badge></template></PaneHead>
          <div class="job">
            <p class="said">{{ job.said }}</p>
            <dl class="work">
              <div v-for="[what, price] in job.work" :key="what"><dt>{{ what }}</dt><dd>{{ money(price) }}</dd></div>
              <div class="total"><dt>Together</dt><dd>{{ money(total(job)) }}</dd></div>
            </dl>
          </div>
          <PaneFoot v-if="job.group !== 'ready'"><Button variant="primary" data-action="finishJob" @click="ready">Ready, tell {{ job.tell }}</Button><Menu :items="more(job)" align="start" label="Add work"><template #trigger="{ toggle, expanded }"><Button v-bind="expanded" @click="toggle">Add work</Button></template></Menu></PaneFoot>
        </template>
        <template v-else #main>
          <EmptyState v-if="listed.some(({ items }) => items.length > 0)" title="Choose a job" />
          <EmptyState v-else kind="all-clear" title="All that was due today is ready"><template #action><Button @click="showAll">Show all jobs</Button></template></EmptyState>
        </template>
        <template v-if="job" #side>
          <PaneHead :title="job.who" />
          <DescriptionList class="facts" stacked :columns="1" :items="[{ key: 'phone', label: 'Telephone', value: job.phone }, { key: 'frame', label: 'Frame number', value: job.frame }, { key: 'bought', label: 'Bought', value: job.bought }]" />
          <template v-if="job.before.length > 0">
            <h3 class="earlier">Here before</h3>
            <ul class="visits"><li v-for="[when, what] in job.before" :key="when"><span>{{ what }}</span><time>{{ when }}</time></li></ul>
          </template>
        </template>
      </Panes>
    </div>
  </section>

  <section>
    <h2>The same on a tablet and on a phone</h2>
    <div class="frames">
      <div v-for="frame in frames" :key="frame.width" class="frame" :style="{ width: frame.width }">
        <Panes v-model="frame.pane" :list="{ label: 'Jobs' }" :main="{ label: 'Job', of: frame.chosen }" :side="{ label: 'Customer', size: 19 }">
          <template #list>
            <PaneHead title="Jobs" :count="jobs.length" />
            <ItemList v-model="frame.chosen" label="Jobs" :groups="groups" @open="frame.pane = 'main'" />
          </template>
          <template #main="{ room }">
            <PaneHead :title="jobOf(frame.chosen).bike" :subtitle="lineOf(jobOf(frame.chosen), room)" />
            <div class="job">
              <p class="said">{{ jobOf(frame.chosen).said }}</p>
              <dl class="work">
                <div v-for="[what, price] in jobOf(frame.chosen).work" :key="what"><dt>{{ what }}</dt><dd>{{ money(price) }}</dd></div>
                <div class="total"><dt>Together</dt><dd>{{ money(total(jobOf(frame.chosen))) }}</dd></div>
              </dl>
            </div>
            <PaneFoot><Button :href="`tel:${jobOf(frame.chosen).phone.replaceAll(' ', '')}`"><template #icon><Icon name="phone" /></template>Call {{ jobOf(frame.chosen).tell }}</Button></PaneFoot>
          </template>
          <template #side>
            <PaneHead :title="jobOf(frame.chosen).who" />
            <DescriptionList class="facts" stacked :columns="1" :items="[{ key: 'phone', label: 'Telephone', value: jobOf(frame.chosen).phone }, { key: 'frame', label: 'Frame number', value: jobOf(frame.chosen).frame }]" />
          </template>
        </Panes>
      </div>
    </div>
  </section>

  <section>
    <h2>A text that keeps the room: the chapters come over it</h2>
    <div class="frame low">
      <Panes v-model="reading" over="list" :list="{ label: 'Chapters', size: 18 }" :main="{ label: 'Instructions', of: chapter }">
        <template #list>
          <PaneHead title="A cupboard with two doors" />
          <ItemList v-model="chapter" label="Chapters" :items="chapters.map(({ id, title }) => ({ id, title }))" @open="reading = 'main'" />
        </template>
        <template #main>
          <PaneHead :title="text.title" />
          <p class="prose">{{ text.text }}</p>
        </template>
      </Panes>
    </div>
  </section>

  <section>
    <h2>A thread that is opened and closed</h2>
    <div class="frame short">
      <Panes v-model="place" :main="{ label: 'Lease' }" :side="{ label: 'Comments', closes: true, bare: true }" @close="clause = undefined">
        <template #main>
          <PaneHead title="Lease for the shop in Mill Street" subtitle="Draft 3, from Amira Haddad" />
          <ol class="lease">
            <li v-for="each in clauses" :key="each.id" :data-open="each.id === clause || undefined">
              <p>{{ each.text }}</p>
              <Button variant="ghost" size="sm" :aria-expanded="each.id === clause" @click="clause = each.id; place = 'side'"><template #icon><Icon name="message-square" size="sm" /></template>{{ each.notes.length === 0 ? 'Comment' : each.notes.length === 1 ? '1 comment' : `${each.notes.length} comments` }}</Button>
            </li>
          </ol>
        </template>
        <template v-if="thread" #side>
          <PaneHead :title="`Comments on clause ${clauses.indexOf(thread) + 1}`" :subtitle="thread.text" />
          <MessageList :key="thread.id" class="notes" :messages="thread.notes" :author-of="(from) => ({ name: people[from] ?? from })" me="me" label="Comments on the clause" />
          <PaneFoot><Composer class="answer" label="Your comment" :draft-key="`lease-${thread.id}`" :send="(message) => send(thread!.id, message)" /></PaneFoot>
        </template>
      </Panes>
    </div>
  </section>

  <section>
    <h2>In an application: from edge to edge, as high as the screen</h2>
    <div class="frame page">
      <AppShell title="Workshop" layout="sidebar" :nav="nav" :account="{ name: 'Ilka Brandt', detail: 'Workshop at the canal', menu: [{ label: 'Profile', icon: 'user' }, { label: 'Sign out', icon: 'log-out' }] }">
        <Page width="fill">
          <PageHeader title="Settings" />
          <Panes v-model="pages" covers="opened" :list="{ label: 'Settings', size: 18 }" :main="{ label: open.title, of: area }">
            <template #list><ItemList v-model="area" label="Settings" :items="areas" @open="pages = 'main'" /></template>
            <template #main>
              <PaneHead :title="open.title" />
              <DescriptionList :columns="1" :items="facts" />
            </template>
          </Panes>
        </Page>
      </AppShell>
    </div>
  </section>

  <Toast />
</template>

<style scoped>
.frames { display: flex; flex-wrap: wrap; gap: var(--ui-space-5); }
.frame { width: 100%; max-width: 100%; height: 34rem; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: clip; }
.frame.short { height: 26rem; }
.frame.low { width: 40rem; height: 17rem; }
/* It holds what is fixed, like a screen; with `contain` Safari finds nothing under a finger there. */
.frame.page { --ui-shell-h: 28rem; height: 28rem; transform: translateZ(0); background: var(--ui-bg); }
.job { display: grid; gap: var(--ui-space-6); max-width: 44rem; padding-block-end: var(--ui-page-p); }
.said { margin: 0; max-width: var(--ui-measure); }
.work { margin: 0; display: grid; font-size: var(--ui-text-sm); }
.work > div { display: flex; justify-content: space-between; gap: var(--ui-space-4); padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.work > .total { border-block-start-color: var(--ui-border-strong); font-weight: var(--ui-weight-semibold); }
.work dd { margin: 0; white-space: nowrap; }
/* Its first line stands where a text would. */
.facts { margin-block-start: calc(-1 * var(--ui-space-2)); }
.earlier { margin: var(--ui-space-6) 0 var(--ui-space-2); font-size: var(--ui-text-sm); }
.visits { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--ui-space-2); font-size: var(--ui-text-sm); }
.visits > li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 var(--ui-space-3); }
.visits time { color: var(--ui-muted); }
.prose { margin: 0; max-width: var(--ui-measure); }
.lease { margin: 0; padding: 0; padding-inline-start: 1.2em; display: grid; gap: var(--ui-space-5); max-width: var(--ui-measure); }
/* What the comments beside it are about is marked like the row of a list, out into the margin, so that the text stays where it is. */
.lease li { position: relative; }
.lease li[data-open]::before { content: ""; position: absolute; z-index: -1; inset-block: calc(-1 * var(--ui-space-2)); inset-inline: calc(-1.2em - var(--ui-space-2)) calc(-1 * var(--ui-space-2)); border-radius: var(--ui-radius-control); background: var(--ui-selected); }
.lease p { margin: 0 0 var(--ui-space-1); }
.lease .ui-button { margin-inline-start: calc(-1 * var(--ui-space-3)); }
/* On one edge with the head and the field. */
.frame .notes > :deep(.ui-messages__box) { --ui-messages-p: var(--ui-page-p); }
.answer { flex: 1; min-width: 0; }
</style>
