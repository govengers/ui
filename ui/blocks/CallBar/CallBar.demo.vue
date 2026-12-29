<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Avatar from '../../Avatar/Avatar.vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import NavList from '../../NavList/NavList.vue'
import CallBar from './CallBar.vue'

const ago = (minutes: number, seconds = 0) => new Date(Date.now() - (minutes * 60 + seconds) * 1000).toISOString()

// A talk that rings, runs and ends.
const talk = ref<'none' | 'starting' | 'running' | 'ended'>('running')
const since = ref(ago(12, 41))
const endedAt = ref<string>()
const muted = ref(true)
const speaker = ref(0)
const speakers = ['Leyla is speaking', 'Bo is speaking', undefined]
let turns: ReturnType<typeof setInterval> | undefined
let next: ReturnType<typeof setTimeout> | undefined
onMounted(() => { turns = setInterval(() => { speaker.value = (speaker.value + 1) % speakers.length }, 3500) })
onBeforeUnmount(() => { clearInterval(turns); clearTimeout(next) })
/** The server is asked first; the Button waits for it. */
const leaving = ref(false)
async function leave() {
  leaving.value = true
  await new Promise((resolve) => setTimeout(resolve, 400))
  leaving.value = false
  clearTimeout(next) // it may still have been ringing
  endedAt.value = new Date().toISOString()
  if (talk.value === 'starting') since.value = endedAt.value
  talk.value = 'ended'
  next = setTimeout(() => { talk.value = 'none' }, 3000)
}
function call() {
  talk.value = 'starting'
  next = setTimeout(() => {
    since.value = new Date().toISOString()
    talk.value = 'running'
  }, 2500)
}

// The conversation one reads meanwhile; the bar leads back to the one the talk is in.
const router = useRouter()
const route = useRoute()
const items = [{ label: 'morning-round', icon: 'hash', to: '#round' }, { label: 'christmas-orders', icon: 'hash', to: '#orders' }, { label: 'vans', icon: 'hash', to: '#vans' }] as const
const said: Record<string, string[]> = {
  '#round': ['Leyla Sandkamp: Van 3 is cooling again, 6 °C since 07:06.', 'Bo Li: Then the hospital stays first, at 06:40.'],
  '#orders': ['Amira Tolan: 214 stollen for the 23rd, 30 more than last year.', 'Tomasz Wrona: I can take the second round to the market, from 10:15.'],
  '#vans': ['Tomasz Wrona: Van 2 is due for service on Thursday.'],
}
const current = computed(() => items.find(({ to }) => to === route.hash) ?? items[1])

const seun = reactive({ state: 'running' as 'running' | 'ended', startedAt: ago(2, 14), until: undefined as string | undefined, muted: false })
const agent = reactive({ state: 'running' as 'running' | 'ended', startedAt: ago(0, 48), until: undefined as string | undefined })
const work = reactive({ state: 'running' as 'running' | 'held' | 'ended', startedAt: ago(134, 9), until: undefined as string | undefined })
/** One that stands still already ends at the time it had: a pause is no work. */
const end = (bar: { state: string; until?: string | undefined }) => { Object.assign(bar, { state: 'ended', until: bar.state === 'held' ? bar.until : new Date().toISOString() }) }
function pause() {
  if (work.state === 'held') Object.assign(work, { state: 'running', startedAt: new Date(Date.parse(work.startedAt) + Date.now() - Date.parse(work.until!)).toISOString(), until: undefined })
  else Object.assign(work, { state: 'held', until: new Date().toISOString() })
}

const states = reactive([
  { state: 'starting' as string, title: 'Tomasz Wrona', startedAt: undefined as string | undefined, until: undefined as string | undefined, muted: false },
  { state: 'held', title: 'Leyla Sandkamp', startedAt: ago(6), until: ago(1, 12), muted: true },
  { state: 'lost', title: 'Bo Li', startedAt: ago(6), until: ago(0, 9), muted: false },
  { state: 'ended', title: 'Amira Tolan', startedAt: ago(74, 30), until: ago(1), muted: false },
])
const line = states[2]!
const drop = () => { Object.assign(line, line.state === 'lost' ? { state: 'running' } : { state: 'lost', until: new Date().toISOString() }) }

const narrow = reactive([
  { title: 'Aleksandra Wiśniewska-Kowalczyk', label: 'Call with Aleksandra Wiśniewska-Kowalczyk', state: 'running' as string, startedAt: ago(62, 5), until: undefined as string | undefined, muted: false as boolean | undefined, note: 'Calling from the car', agent: false },
  { title: 'Checking 64 delivery notes', label: 'Agent at work', state: 'running', startedAt: ago(0, 48), until: undefined, muted: undefined, note: '31 of 64, two do not match', agent: true },
  { title: 'Seun Adeyi', label: 'Call with Seun Adeyi', state: 'lost', startedAt: ago(21, 40), until: ago(0, 20), muted: false, note: undefined, agent: false },
])
</script>

<template>
  <section>
    <h2>A talk goes on while one reads somewhere else</h2>
    <div class="app">
      <aside class="side">
        <NavList :entries="items" :current="current" label="Conversations" />
        <CallBar
          v-if="talk !== 'none'" v-model:muted="muted" class="foot" title="Morning round" label="Talk in Morning round" :state="talk" :started-at="since" :until="endedAt"
          :note="speakers[speaker]" :speaking="speakers[speaker] !== undefined" :actions="{ mute: 'muteMe', end: 'leaveTalk' }" :ending="leaving" @open="router.push({ hash: '#round', query: route.query })" @end="leave"
        />
        <Button v-else class="foot" @click="call"><template #icon><Icon name="headphones" /></template>Start a talk</Button>
      </aside>
      <div class="view">
        <h3>{{ current.label }}</h3>
        <p v-for="message in said[current.to]" :key="message">{{ message }}</p>
      </div>
    </div>
  </section>

  <section>
    <h2>A person, a task, an agent</h2>
    <div class="bars">
      <CallBar v-model:muted="seun.muted" title="Seun Adeyi" label="Call with Seun Adeyi" :state="seun.state" :started-at="seun.startedAt" :until="seun.until" @end="end(seun)"><template #lead><Avatar name="Seun Adeyi" size="sm" /></template></CallBar>
      <CallBar title="Window frames, second coat" label="Time on Window frames, second coat" :started-at="work.startedAt" :state="work.state" :until="work.until" note="Lindenhof, house B" held-label="Paused" icon="clock" end-icon="circle-stop" end-label="Stop the time" @end="end(work)">
        <template #controls><Button size="sm" variant="ghost" :label="work.state === 'held' ? 'Go on' : 'Pause'" @click="pause"><template #icon><Icon :name="work.state === 'held' ? 'play' : 'pause'" /></template></Button></template>
      </CallBar>
      <CallBar title="Checking 64 delivery notes" label="Agent at work" :state="agent.state" :started-at="agent.startedAt" :until="agent.until" note="31 of 64, two do not match" icon="bot" end-icon="circle-stop" end-label="Stop the agent" @end="end(agent)" />
    </div>
  </section>

  <section>
    <h2>It rings, waits, loses the line, is over</h2>
    <div class="bars">
      <CallBar v-for="one in states" :key="one.title" v-model:muted="one.muted" :title="one.title" :label="`Call with ${one.title}`" :state="one.state as 'running'" :started-at="one.startedAt" :until="one.until" @end="end(one)" />
    </div>
    <p class="under"><Button size="sm" :disabled="line.state === 'ended'" @click="drop">{{ line.state === 'lost' ? 'The line comes back' : 'The line goes down' }}</Button></p>
  </section>

  <section>
    <h2>In a narrow column, and with a long name</h2>
    <div class="narrow">
      <CallBar
        v-for="one in narrow" :key="one.title" v-model:muted="one.muted" :title="one.title" :label="one.label" :state="one.state as 'running'" :started-at="one.startedAt" :until="one.until" :note="one.note"
        :icon="one.agent ? 'bot' : 'headphones'" :end-icon="one.agent ? 'circle-stop' : 'phone-off'" :end-label="one.agent ? 'Stop the agent' : undefined" @end="end(one)"
      />
    </div>
  </section>
</template>

<style scoped>
.app { display: grid; grid-template-columns: 17rem minmax(0, 1fr); max-width: 44rem; height: 20rem; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface); overflow: hidden; }
.side { display: flex; flex-direction: column; gap: var(--ui-space-2); padding: var(--ui-space-2); background: var(--ui-bg); border-inline-end: var(--ui-border-width) solid var(--ui-divider); }
.foot { margin-block-start: auto; }
.view { display: grid; align-content: start; gap: var(--ui-space-2); padding: var(--ui-space-4); font-size: var(--ui-text-sm); }
.under { margin-block-start: var(--ui-space-3); }
.bars { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 19rem), 1fr)); gap: var(--ui-space-3); max-width: 62rem; }
.narrow { display: grid; gap: var(--ui-space-3); max-width: 12.5rem; }
@media (width < 40rem) { .app { grid-template-columns: 1fr; height: auto; } .side { border: 0; } .view { grid-row: 1; border-block-end: var(--ui-border-width) solid var(--ui-divider); } }
</style>
