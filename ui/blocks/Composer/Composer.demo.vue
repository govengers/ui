<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import Button from '../../Button/Button.vue'
import Checkbox from '../../Checkbox/Checkbox.vue'
import Icon from '../../Icon/Icon.vue'
import Menu from '../../Menu/Menu.vue'
import { formatBytes } from '../../format'
import Composer from './Composer.vue'
import type { ComposerChip, ComposerMessage, ComposerTrigger } from './composer'

const timers = new Set<ReturnType<typeof setTimeout>>()
const later = (ms: number, act: () => void) => {
  const timer = setTimeout(act, ms)
  timers.add(timer)
  return timer
}
onBeforeUnmount(() => timers.forEach(clearTimeout))
// In place of your server: what takes `ms` here is the call there, what rejects here is its refusal.
const answer = (ms: number, failure?: Error) => new Promise<void>((resolve, reject) => later(ms, () => (failure ? reject(failure) : resolve())))

// To the drivers of a bakery: people, conversations, files.
const triggers: ComposerTrigger[] = [
  { sign: '@', label: 'Mention somebody', icon: 'at-sign', options: [
    { value: 'leyla', label: 'Leyla Sandkamp', hint: 'Dispatch', icon: 'user' }, { value: 'tomasz', label: 'Tomasz Wrona', hint: 'Van 3, on the road until 11:00', icon: 'user' },
    { value: 'bo', label: 'Bo Li', hint: 'Night shift', icon: 'user' }, { value: 'amira', label: 'Amira Tolan', hint: 'Not in this conversation', icon: 'user' }, { value: 'aleksandra', label: 'Aleksandra Wiśniewska-Kowalczyk', hint: 'Café Morgenrot, guest', icon: 'user' },
  ] },
  { sign: '#', label: 'Conversations', options: [{ value: 'round', label: 'morning-round', icon: 'hash' }, { value: 'orders', label: 'christmas-orders', icon: 'hash' }, { value: 'vans', label: 'vans', hint: 'Service and repairs', icon: 'hash' }] },
]
const text = ref('')
const chips = ref<readonly ComposerChip[]>([{ id: 'note', label: 'Delivery note 88417.pdf', icon: 'file-text', hint: '182 KB' }, { id: 'photo', label: 'Cooling van 3, display.jpg', icon: 'image', progress: 0.62 }])
later(2600, () => { chips.value = chips.value.map((chip) => (chip.id === 'photo' ? { ...chip, progress: 1, hint: '1.4 MB' } : chip)) })
let count = 0
/** Your upload: `progress` while it runs, `hint` when it is there, `error` when it was refused. */
function upload(files: File[]) {
  for (const file of files) {
    const id = `file-${++count}`
    const change = (more: Partial<ComposerChip>) => { chips.value = chips.value.map((chip) => (chip.id === id ? { ...chip, ...more } : chip)) }
    chips.value = [...chips.value, { id, label: file.name, icon: file.type.startsWith('image/') ? 'image' : 'file', progress: 0 }]
    if (file.size > 20_000_000) change({ progress: undefined, error: 'Larger than 20 MB.' })
    else for (const [step, share] of [0.3, 0.7, 1].entries()) later(400 * (step + 1), () => change(share < 1 ? { progress: share } : { progress: share, hint: formatBytes(file.size, 'en') }))
  }
}
const sent = ref<string[]>([])
const line = (message: ComposerMessage) => [message.text, ...message.chips.map((chip) => chip.label)].filter(Boolean).join(', ')
const channel = ref(false)
/** Where a message goes, as it was ticked when Send was pressed. */
const where = ({ stamp }: ComposerMessage) => (stamp ? 'Morning round and Drivers' : 'Morning round')
/** Your call goes here: give its promise back, and the text goes when it is answered. */
function send(message: ComposerMessage) {
  sent.value = [`Sent to ${where(message)}: ${line(message)}`, ...sent.value].slice(0, 3)
}
async function plan(message: ComposerMessage) {
  await answer(600)
  sent.value = [`Goes to ${where(message)} tomorrow at 08:00: ${line(message)}`, ...sent.value].slice(0, 3)
}
const joined = ref(false)
const night = ref<InstanceType<typeof Composer> | null>(null)
async function join() {
  joined.value = true
  await nextTick()
  night.value?.focus()
}
const reply = ref('')

// An agent: Send turns into Stop, what is asked meanwhile waits.
const answering = ref(false)
const mode = ref('Answers')
const question = ref('')
let end: ReturnType<typeof setTimeout> | undefined
async function ask(message: ComposerMessage) {
  await answer(300)
  stopped.value = false
  answering.value = true
  asked.value = message.text
  how.value = String(message.stamp)
  write()
}
/** The answer of your server, as it streams in. */
const words = 'This answer is played, one word after the other, so that you can stop it in the middle or ask the next thing while it is being written. What is there when you stop stays there.'.split(' ')
const said = ref('')
function write(count = 1) {
  said.value = words.slice(0, count).join(' ')
  if (count < words.length) end = later(220, () => write(count + 1))
  else answering.value = false
}
const asked = ref('')
const stopped = ref(false)
/** How the question on its way was asked: the mode may have changed since. */
const how = ref('')
async function halt() {
  await answer(200)
  clearTimeout(end)
  stopped.value = true
  answering.value = false
}
const about = ref<readonly ComposerChip[]>([{ id: 'customer', label: 'Café Morgenrot', icon: 'users', hint: '14 orders' }])
const commands: ComposerTrigger[] = [{ sign: '/', label: 'Commands', first: true, icon: 'command', options: [
  { value: 'new', label: 'New conversation', icon: 'plus', run: () => { asked.value = said.value = '' } },
  { value: 'orders', label: 'Open orders of this customer', icon: 'package', insert: 'Which orders of Café Morgenrot are still open?' },
  { value: 'month', label: 'Compare with last month', icon: 'chart-column', insert: 'Compare what Café Morgenrot ordered with last month.' },
] }]

// What can go wrong.
const slow = (message: ComposerMessage) => answer(message.text.length > 0 ? 2500 : 0)
let tries = 0
const failing = () => answer(500, ++tries % 2 ? Object.assign(new Error('You were removed from this conversation.'), { status: 403 }) : undefined)
const failed = ref('Who takes the new café on Kelder Street tomorrow?')
const long = ref('Van 3 goes to the workshop on Thursday. Leyla has asked for a spare one, it is smaller and takes 260 pieces, so stops 24 to 31 move to van 1. The hospital knows that the rolls come at 06:40.')
// Written in a tunnel: it waits over the field, and goes out when the box is unticked.
const offline = ref(true)
const away = ref('Stop 12 is done, the crates are back in the van.')
const tunnel = ref<InstanceType<typeof Composer> | null>(null)
onMounted(() => { void tunnel.value?.submit() })
const kept = ref('The invoice for the hospital goes out today, 1,284.60 EUR.')
const edited = ref(kept.value)
const modeItems = computed(() => [
  { label: 'Answers', icon: 'message-square' as const, run: () => { mode.value = 'Answers' } },
  { label: 'Shows me where', icon: 'mouse-pointer' as const, run: () => { mode.value = 'Shows me where' } },
  { label: 'Does it for me', icon: 'hand' as const, run: () => { mode.value = 'Does it for me' } },
])
</script>

<template>
  <section>
    <h2>A message with files, people and formatting</h2>
    <div class="place">
      <Composer v-model="text" v-model:chips="chips" label="Message Morning round" :send="send" :stamp="channel" action="sendMessage" draft-key="demo-morning-round" attach :formats="['bold', 'italic', 'link', 'code']" :triggers="triggers" :send-options="[{ label: 'Tomorrow at 08:00', icon: 'clock', send: plan }]" @files="upload">
        <template #below><Checkbox v-model="channel" label="Show it in Drivers, too" /></template>
      </Composer>
      <ul v-if="sent.length > 0" class="sent" aria-live="polite"><li v-for="each in sent" :key="each">{{ each }}</li></ul>
    </div>
  </section>

  <section>
    <h2>To an agent: Stop while it answers, and the next question waits</h2>
    <div class="place narrow">
      <p class="state" role="status">{{ answering ? `${how}, working on "${asked}"` : asked ? (stopped ? 'Stopped.' : 'Done.') : 'Type / for commands.' }}</p>
      <p v-if="said">{{ said }}</p>
      <Composer v-model="question" v-model:chips="about" label="Ask the order assistant" :send="ask" :stamp="mode" require-text :unfolded="mode !== 'Answers'" action="askAgent" :answering="answering" :stop="halt" stop-action="cancelAnswer" :triggers="commands">
        <template #tools>
          <Menu :items="modeItems" align="start" label="What the assistant does"><template #trigger="{ toggle, expanded }"><Button size="sm" variant="ghost" v-bind="expanded" @click="toggle">{{ mode }}<template #trailing><Icon name="chevron-down" /></template></Button></template></Menu>
        </template>
      </Composer>
    </div>
  </section>

  <section>
    <h2>One line, and nothing else</h2>
    <div class="place narrow">
      <Composer label="Reply to Leyla Sandkamp" :send="({ text }) => { reply = text }" draft-key="demo-reply" />
      <p class="state" role="status">{{ reply ? `Leyla has your reply: ${reply}` : '' }}</p>
    </div>
  </section>

  <section>
    <h2>Slow, refused, too long, without a connection</h2>
    <div class="place">
      <Composer label="Message on a slow line" :send="slow" />
      <Composer v-model="failed" label="Message Morning round" :send="failing" />
      <Composer v-model="long" label="Text message to the drivers" :send="send" :limit="160" />
      <Composer ref="tunnel" v-model="away" label="Message Drivers" :send="send" :offline="offline" />
      <Checkbox v-model="offline" label="The connection is gone" />
    </div>
  </section>

  <section>
    <h2>Changing a message, and where nobody can write</h2>
    <div class="place">
      <Composer v-model="edited" label="Change the message" name="change" editing :send="({ text }) => { kept = text; edited = text }" @cancel="edited = kept" />
      <p class="state" role="status">It says: {{ kept }}</p>
      <Composer label="Message Announcements" :send="send" closed="Leyla Sandkamp posts here. You can react and reply." />
      <Composer ref="night" label="Message Night shift" :send="() => undefined" :closed="joined ? undefined : 'Join this channel to write in it.'"><template #closed><Button size="sm" variant="primary" @click="join">Join</Button></template></Composer>
    </div>
  </section>
</template>

<style scoped>
.place { display: grid; gap: var(--ui-space-4); max-width: 44rem; }
.narrow { max-width: 24rem; }
.sent { margin: 0; padding: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); list-style: none; }
.state { color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
