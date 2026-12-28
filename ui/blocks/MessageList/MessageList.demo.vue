<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import Banner from '../../Banner/Banner.vue'
import Button from '../../Button/Button.vue'
import CopyButton from '../../CopyButton/CopyButton.vue'
import EmptyState from '../../EmptyState/EmptyState.vue'
import Icon from '../../Icon/Icon.vue'
import ReactionBar from '../../ReactionBar/ReactionBar.vue'
import ReactionPicker from '../../ReactionBar/ReactionPicker.vue'
import type { Reaction } from '../../ReactionBar/reactions'
import Composer from '../Composer/Composer.vue'
import type { ComposerMessage } from '../Composer/composer'
import MessageList from './MessageList.vue'
import type { ListMessage } from './rows'

interface Message extends ListMessage { reactions?: Reaction[] }

/** `at(1, '16:47')`: yesterday at that time. */
function at(daysAgo: number, time: string): string {
  const day = new Date()
  day.setDate(day.getDate() - daysAgo)
  day.setHours(Number(time.slice(0, 2)), Number(time.slice(3)), 0, 0)
  return day.toISOString()
}
let count = 0
const say = (when: string, from: string, text: string, more: Partial<Message> = {}): Message => ({ id: `m${++count}`, from, at: when, text, ...more })

const people: Record<string, string> = { ines: 'Ines Halvorsen', tomasz: 'Tomasz Wrona', leyla: 'Leyla Sandkamp', bo: 'Bo Li', aleksandra: 'Aleksandra Wiśniewska-Kowalczyk' }
const authorOf = (id: string) => ({ name: people[id] ?? id })
const timers = new Set<ReturnType<typeof setTimeout>>()
const later = (ms: number, act: () => void) => void timers.add(setTimeout(act, ms))
onBeforeUnmount(() => timers.forEach(clearTimeout))

// The morning round of a bakery that delivers to 31 cafés, seen by Ines at the desk.
const round = ref<Message[]>([
  say(at(1, '15:12'), 'leyla', 'Tomorrow has 31 stops, 4 of them new. Van 2 takes the hospital first, they want the rolls by 06:15.'),
  say(at(1, '15:40'), 'bo', 'The oven for the rye is back since noon. 180 loaves are planned for the night shift.'),
  say(at(1, '16:05'), 'ines', 'Café Morgenrot moves their order to 07:30, their new cook starts at seven.', { reactions: [{ mark: 'agree', names: ['Leyla Sandkamp'] }] }),
  say(at(0, '05:48'), 'tomasz', 'Loaded, 412 pieces. The cooling in van 3 shows 9 degrees and does not go down.'),
  say(at(0, '05:51'), 'tomasz', 'The doors were open for ten minutes at most.'),
  say(at(0, '05:54'), 'leyla', 'Move the cream tarts to van 1, that one leaves at 06:20. The bread can stay.', { reactions: [{ mark: 'onIt', names: ['Bo Li'] }, { mark: 'agree', names: ['Tomasz Wrona'], mine: true }] }),
  say(at(0, '06:02'), 'bo', '38 tarts are in van 1 now, with two boxes of ice packs beside them. That holds until about nine.'),
])
const newFrom = ref<string | undefined>(round.value[4]!.id)
const typing = ref<string[]>([])
const editing = ref<string>()
const changed = ref('')
const edit = (list: Message[], id: string, change: Partial<Message>) => list.map((message) => (message.id === id ? { ...message, ...change } : message))

function send({ text }: ComposerMessage) {
  const mine = say(new Date().toISOString(), 'ines', text, { state: 'sending' })
  round.value = [...round.value, mine]
  newFrom.value = undefined
  later(500, () => { round.value = edit(round.value, mine.id, { state: undefined }) })
  later(1400, () => { typing.value = ['Leyla Sandkamp'] })
  later(3600, () => {
    typing.value = []
    round.value = [...round.value, say(new Date().toISOString(), 'leyla', 'Noted, I put it on the plan for tomorrow.')]
  })
}
function react(message: Message, mark: string) {
  const reactions = message.reactions ?? []
  const there = reactions.find((reaction) => reaction.mark === mark)
  round.value = edit(round.value, message.id, {
    reactions: there ? reactions.map((reaction) => (reaction === there ? { ...reaction, mine: !reaction.mine } : reaction)).filter((reaction) => reaction.mine || reaction.names.length > 0) : [...reactions, { mark, names: [], mine: true }],
  })
}
function startEdit(message: Message) {
  editing.value = message.id
  changed.value = message.text
}
function save({ text }: ComposerMessage) {
  round.value = edit(round.value, editing.value!, { text, editedAt: new Date().toISOString() })
  editing.value = undefined
}
function editLast() {
  const mine = round.value.filter((message) => message.from === 'ines' && !message.deletedAt).at(-1)
  if (mine) startEdit(mine)
}

// A conversation somebody reads further up while it goes on below, with earlier pages above.
const lines = ['Stop 4 is done.', 'The bridge at the harbour is closed, I take the ring road.', 'Then the school gets theirs first, I told them.', 'The café on Kelder Street has a new bell, it is behind the drainpipe. I leave a note for whoever comes tomorrow.', 'They ask for two loaves more from Monday on.', 'Signed and stamped, the empty crates are back in the van.', 'Nobody opens at the side door. I ring the bell at the front.', 'The cooling holds 8 degrees now.']
const drivers = ['tomasz', 'leyla', 'bo']
const page = (from: number, size: number): Message[] => Array.from({ length: size }, (_, nth) => {
  const index = from + nth
  // Most write twice before somebody else does.
  return { id: `p${index}`, from: drivers[Math.abs(Math.floor(index / 2) * 7) % 5 % 3]!, at: new Date(Date.now() - ((60 - index) * 7 + (index % 2 ? 0 : -5)) * 60_000).toISOString(), text: lines[Math.abs(index * 5) % lines.length]! }
})
const long = ref(page(0, 40))
const older = ref<'more' | 'loading' | 'failed' | undefined>('more')
let pages = 0
let refused = false
function loadOlder() {
  older.value = 'loading'
  later(900, () => {
    // The second page fails once, so that the way back shows.
    if (pages === 1 && !refused) {
      refused = true
      older.value = 'failed'
      return
    }
    pages += 1
    long.value = [...page(-20 * pages, 20), ...long.value]
    older.value = pages < 4 ? 'more' : undefined
  })
}
let next = 40
function arrive(many: number) {
  for (let nth = 0; nth < many; nth++) later(nth * 120, () => { long.value = [...long.value, { ...page(next, 1)[0]!, at: new Date().toISOString() }]; next += 1 })
}

// What became of a message.
const fates = ref<Message[]>([
  say(at(0, '09:02'), 'ines', 'The invoice for the hospital goes out today, 1,284.60 EUR.', { editedAt: at(0, '09:04') }),
  say(at(0, '09:20'), 'tomasz', '', { deletedAt: at(0, '09:21') }),
  say(at(0, '09:26'), 'ines', 'Who takes the new café on Kelder Street tomorrow?', { state: 'failed', error: 'The server did not answer.' }),
  say(at(0, '09:33'), 'ines', 'I am back at the desk at eleven.', { state: 'waiting' }),
  say(at(0, '09:34'), 'ines', 'Please leave the keys of van 3 at the front.', { state: 'sending' }),
])
function sendAgain(id: string) {
  fates.value = edit(fates.value, id, { state: 'sending', error: undefined })
  later(900, () => { fates.value = edit(fates.value, id, { state: undefined }) })
}

// Two who talk.
const talk: Message[] = [
  say(at(0, '10:14'), 'me', 'Which cafés have ordered less than last month?'),
  say(at(0, '10:14'), 'agent', 'Three of 31. Café Morgenrot is down by 18 loaves a week since they changed their opening hours. The school and the hospital kiosk are each about a tenth lower, which is usual in December.'),
  say(at(0, '10:16'), 'me', 'Write to Café Morgenrot and ask whether the new order is meant to stay.'),
]
const partner = computed(() => (id: string) => ({ name: id === 'agent' ? 'Order assistant' : 'Ines Halvorsen' }))
const state = ref<'empty' | 'loading' | 'failed'>('empty')
</script>

<template>
  <section>
    <h2>A morning round, read and answered</h2>
    <div class="window">
      <header class="head"><strong>Morning round</strong><span>Leyla, Tomasz, Bo and you</span></header>
      <MessageList :messages="round" :author-of="authorOf" me="ines" label="Messages in Morning round" :new-from="newFrom" :typing="typing" @read="newFrom = undefined">
        <template #text="{ message }">
          <Composer v-if="editing === message.id" v-model="changed" label="Change the message" name="change" editing autofocus :send="save" @cancel="editing = undefined" />
          <template v-else>{{ message.text }}</template>
        </template>
        <template #extras="{ message }"><ReactionBar class="under" :reactions="message.reactions ?? []" action="toggleReaction" @toggle="react(message, $event)" /></template>
        <template #actions="{ message }"><template v-if="editing !== message.id">
          <ReactionPicker :chosen="message.reactions?.filter((reaction) => reaction.mine).map((reaction) => reaction.mark)" action="toggleReaction" @pick="react(message, $event)" />
          <CopyButton :value="message.text" size="sm" />
          <template v-if="message.from === 'ines'">
            <Button size="sm" variant="ghost" label="Edit" data-action="editMessage" @click="startEdit(message)"><template #icon><Icon name="pencil" /></template></Button>
            <Button size="sm" variant="ghost" label="Delete" data-action="deleteMessage" @click="round = edit(round, message.id, { deletedAt: message.at })"><template #icon><Icon name="trash" /></template></Button>
          </template>
        </template></template>
      </MessageList>
      <Composer class="foot" label="Message Morning round" :send="send" action="sendMessage" @last="editLast" />
    </div>
  </section>

  <section>
    <h2>Reading further up while more comes in</h2>
    <p class="tools"><Button size="sm" @click="arrive(1)">One message</Button><Button size="sm" @click="arrive(20)">Twenty messages</Button></p>
    <div class="window">
      <MessageList :messages="long" :author-of="authorOf" me="ines" label="Messages of the drivers" :older="older" @older="loadOlder">
        <template #start><div class="start"><strong>Drivers</strong><p>Leyla made this conversation on 03.02.2025, for everything that happens between the ramp and the last stop.</p></div></template>
      </MessageList>
    </div>
  </section>

  <section>
    <h2>Edited, deleted, not sent, waiting</h2>
    <div class="window short">
      <MessageList :messages="fates" :author-of="authorOf" me="ines" label="Messages of the office" @retry="sendAgain" @recall="fates = fates.filter((message) => message.id !== $event)" />
    </div>
  </section>

  <section>
    <h2>A question and its answer</h2>
    <div class="window narrow"><MessageList :messages="talk" :author-of="partner" me="me" variant="turns" label="Conversation with the order assistant" /></div>
  </section>

  <section>
    <h2>Before the first message, while it loads, when it fails</h2>
    <p class="tools"><Button v-for="kind in (['empty', 'loading', 'failed'] as const)" :key="kind" size="sm" :aria-pressed="state === kind" @click="state = kind">{{ { empty: 'New', loading: 'Loading', failed: 'Failed' }[kind] }}</Button></p>
    <div class="window short">
      <MessageList :messages="[]" :author-of="authorOf" label="Messages in Christmas orders" :loading="state === 'loading'" :error="state === 'failed' ? 'The conversation could not be read. Check your connection.' : undefined" @reload="state = 'loading'">
        <template #empty><EmptyState icon="message-square" title="Christmas orders" description="Leyla made this conversation today. 12 people can read it." /></template>
      </MessageList>
    </div>
  </section>

  <section>
    <h2>In a side pane, with the one that is meant</h2>
    <div class="window pane"><MessageList :messages="round.slice(0, 6)" :author-of="authorOf" me="ines" label="Search result" :marked="round[3]!.id" /></div>
  </section>
</template>

<style scoped>
.window { display: flex; flex-direction: column; max-width: 48rem; height: 32rem; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface); overflow: hidden; }
.short { height: 24rem; }
.narrow { max-width: 26rem; height: 24rem; }
.pane { max-width: 20rem; height: 26rem; }
.head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--ui-space-3); padding: var(--ui-space-3) var(--ui-space-5); border-bottom: var(--ui-border-width) solid var(--ui-divider); }
.head > span { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.foot { padding: 0 var(--ui-space-4) var(--ui-space-4); }
.under { margin-block-start: var(--ui-space-1); }
.start { padding: var(--ui-space-6) var(--ui-space-5) var(--ui-space-4); }
.start > p { max-width: 50ch; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.tools { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); margin-block-end: var(--ui-space-3); }
</style>
