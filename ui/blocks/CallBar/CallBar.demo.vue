<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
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
function leave() {
  talk.value = 'ended'
  endedAt.value = new Date().toISOString()
  next = setTimeout(() => { talk.value = 'none' }, 3000)
}
function call() {
  talk.value = 'starting'
  next = setTimeout(() => {
    since.value = new Date().toISOString()
    talk.value = 'running'
  }, 2500)
}

const items = [{ label: 'morning-round', icon: 'hash', to: '#round' }, { label: 'christmas-orders', icon: 'hash', to: '#orders', count: 3 }, { label: 'vans', icon: 'hash', to: '#vans' }, { label: 'Leyla Sandkamp', icon: 'user', to: '#leyla' }] as const
const paused = ref<string>()
const work = ref(ago(134, 9))
const pause = () => {
  if (paused.value) work.value = new Date(Date.parse(work.value) + Date.now() - Date.parse(paused.value)).toISOString()
  paused.value = paused.value ? undefined : new Date().toISOString()
}
const opened = ref('')
</script>

<template>
  <section>
    <h2>A talk goes on while one reads somewhere else</h2>
    <div class="app">
      <aside class="side">
        <NavList :entries="items" :current="items[0]" label="Conversations" />
        <CallBar
          v-if="talk !== 'none'" v-model:muted="muted" class="foot" title="Morning round" label="Talk in Morning round" :state="talk" :started-at="since" :until="endedAt"
          :note="speakers[speaker]" :speaking="speakers[speaker] !== undefined" :actions="{ mute: 'muteMe', end: 'leaveTalk' }" @open="opened = 'The talk opens beside the messages.'" @end="leave"
        />
        <Button v-else class="foot" @click="call"><template #icon><Icon name="headphones" /></template>Start a talk</Button>
      </aside>
      <p class="view" role="status">{{ opened || 'The view changes, the talk stays at the foot of the sidebar.' }}</p>
    </div>
  </section>

  <section>
    <h2>A person, a task, an agent</h2>
    <div class="bars">
      <CallBar title="Seun Adeyi" label="Call with Seun Adeyi" :started-at="ago(2, 14)" :muted="false"><template #lead><Avatar name="Seun Adeyi" size="sm" /></template></CallBar>
      <CallBar title="Window frames, second coat" label="Time on Window frames, second coat" :started-at="work" :state="paused ? 'held' : 'running'" :until="paused" :note="paused ? 'Paused' : 'Lindenhof, house B'" icon="clock" end-icon="circle-stop" end-label="Stop the time">
        <template #controls><Button size="sm" variant="ghost" :label="paused ? 'Go on' : 'Pause'" @click="pause"><template #icon><Icon :name="paused ? 'play' : 'pause'" /></template></Button></template>
      </CallBar>
      <CallBar title="Checking 64 delivery notes" label="Agent at work" :started-at="ago(0, 48)" note="31 of 64, two do not match" icon="bot" end-icon="circle-stop" end-label="Stop the agent" />
    </div>
  </section>

  <section>
    <h2>It rings, waits, loses the line, is over</h2>
    <div class="bars">
      <CallBar title="Tomasz Wrona" label="Call with Tomasz Wrona" state="starting" :muted="false" />
      <CallBar title="Tomasz Wrona" label="Call with Tomasz Wrona, on hold" state="held" :started-at="ago(6)" :until="ago(1, 12)" :muted="true" />
      <CallBar title="Tomasz Wrona" label="Call with Tomasz Wrona, line lost" state="lost" :started-at="ago(6)" :until="ago(0, 9)" :muted="false" />
      <CallBar title="Tomasz Wrona" label="Call with Tomasz Wrona, over" state="ended" :started-at="ago(74, 30)" :until="ago(1)" />
    </div>
  </section>

  <section>
    <h2>In a narrow column, and with a long name</h2>
    <div class="narrow">
      <CallBar title="Aleksandra Wiśniewska-Kowalczyk" label="Call with Aleksandra Wiśniewska-Kowalczyk" :started-at="ago(62, 5)" note="Calling from the car" :muted="false" />
    </div>
  </section>
</template>

<style scoped>
.app { display: grid; grid-template-columns: 17rem minmax(0, 1fr); max-width: 44rem; height: 20rem; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface); overflow: hidden; }
.side { display: flex; flex-direction: column; gap: var(--ui-space-2); padding: var(--ui-space-2); border-inline-end: var(--ui-border-width) solid var(--ui-divider); }
.foot { margin-block-start: auto; }
.view { padding: var(--ui-space-4); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.bars { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 19rem), 1fr)); gap: var(--ui-space-3); max-width: 62rem; }
.narrow { max-width: 12.5rem; }
@media (width < 40rem) { .app { grid-template-columns: 1fr; } .view { display: none; } }
</style>
