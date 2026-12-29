<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, useTemplateRef } from 'vue'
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

interface Message extends ListMessage {
  reactions?: Reaction[]
  /** The id of the message it answers. */
  answers?: string | undefined
}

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
  say(at(0, '05:54'), 'leyla', 'Move the cream tarts to van 1, that one leaves at 06:20. The bread can stay.', { answers: 'm4', reactions: [{ mark: 'onIt', names: ['Bo Li'] }, { mark: 'agree', names: ['Tomasz Wrona'], mine: true }] }),
  say(at(0, '06:02'), 'bo', '38 tarts are in van 1 now, with two boxes of ice packs beside them. That holds until about nine.'),
])
const newFrom = ref<string | undefined>(round.value[4]!.id)
const typing = ref<string[]>([])
const editing = ref<string>()
/** What was changed and not saved, by message: one that is opened after another keeps its own words. */
const drafts = reactive(new Map<string, string>())
const changed = computed({ get: () => drafts.get(editing.value!) ?? said(editing.value!)?.text ?? '', set: (text) => void drafts.set(editing.value!, text) })
const edit = (list: Message[], id: string, change: Partial<Message>) => list.map((message) => (message.id === id ? { ...message, ...change } : message))

const said = (id: string) => round.value.find((message) => message.id === id)
const nameOf = (id: string) => (said(id)?.from === 'ines' ? 'You' : authorOf(said(id)?.from ?? '').name)
/** What an answer shows of the message it is about; a deleted one is gone there, too. */
const quoted = (id: string) => (said(id)?.deletedAt ? 'Message deleted' : `${nameOf(id)}: ${said(id)?.text}`)
/** The message the next one answers. */
const answering = ref<string>()
const [writer, morning, desk] = [useTemplateRef('writer'), useTemplateRef('morning'), useTemplateRef('desk')]
function answer(message: Message) {
  answering.value = message.id
  writer.value?.focus()
}
function send({ text }: ComposerMessage) {
  const mine = say(new Date().toISOString(), 'ines', text, { state: 'sending', answers: answering.value })
  answering.value = undefined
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
}
function save({ text }: ComposerMessage) {
  round.value = edit(round.value, editing.value!, { text, editedAt: new Date().toISOString() })
  endEdit()
}
/** The field that was written in goes with the change: one writes on below. */
function endEdit() {
  drafts.delete(editing.value!)
  editing.value = undefined
  writer.value?.focus()
}
function editLast() {
  const mine = round.value.filter((message) => message.from === 'ines' && !message.deletedAt).at(-1)
  if (mine) startEdit(mine)
}
/** Delete stands right beside Edit: for ten seconds the message can be had back as it was, from where it stood. */
const removed = ref<Message>()
let offer: ReturnType<typeof setTimeout> | undefined
function remove(message: Message) {
  removed.value = message
  round.value = edit(round.value, message.id, { text: '', deletedAt: new Date().toISOString() })
  clearTimeout(offer)
  timers.add(offer = setTimeout(() => { removed.value = undefined }, 10_000))
}
function putBack() {
  const message = removed.value!
  removed.value = undefined
  round.value = round.value.map((each) => (each.id === message.id ? message : each))
}

// A conversation somebody reads further up while it goes on below, with earlier pages above: the round of two vans, stop by stop.
const drive: readonly [from: string, text: string][] = [
  ['leyla', 'Good morning. 31 stops today, the hospital comes first.'], ['tomasz', 'Van 3 is loaded, 412 pieces.'], ['bo', 'Van 1, too. I take the harbour side, stops 17 to 31.'], ['tomasz', 'Leaving now.'],
  ['tomasz', 'City Hospital: 220 rolls, at the ramp. Ms Auer signed.'], ['tomasz', 'They gave back 11 crates, one is broken.'], ['bo', 'Harbour kiosk is done, 60 rolls.'], ['leyla', 'The broken crate goes on the list.'],
  ['tomasz', 'Lindenhof school: the caretaker lets me in at the side.'], ['bo', 'Ferry café: 45 croissants. They ask for ten more from Monday on.'], ['leyla', 'Ten more for the ferry café from Monday, noted.'], ['tomasz', 'Station bakery: 90 pretzels, all of them.'],
  ['bo', 'The bridge at the harbour is closed, I take the ring road.'], ['leyla', 'Then the boat club gets theirs a quarter of an hour later. I call them.'], ['tomasz', 'Café on Kelder Street: the new bell is behind the drainpipe. I left a note for whoever comes tomorrow.'], ['tomasz', 'Kindergarten on Birch Lane, 32 rolls without seeds.'],
  ['bo', 'Boat club done, nobody minded.'], ['bo', 'The market hall wants the invoice by mail and no longer on paper.'], ['leyla', 'Changed for the market hall.'], ['tomasz', 'Town hall canteen: 2 trays of plum cake. One corner is squashed, they took it for half.'],
  ['leyla', 'I write a credit note for that corner.'], ['bo', 'Fish hall: 80 bread rolls. The lift is out of order, so I carried.'], ['tomasz', 'Fire station: 24 loaves, and they had coffee for me.'], ['tomasz', 'The cooling holds 6 degrees now.'],
  ['bo', 'Hotel at the pier: 130 rolls, 40 croissants, 12 baguettes.'], ['bo', 'Their kitchen asks whether we bake gluten free.'], ['leyla', 'Not before summer. I send them the address of the mill.'], ['tomasz', 'Music school is closed for the holidays. The 30 rolls are back in the van.'],
  ['leyla', 'Can the retirement home take them? I ask.'], ['leyla', 'They do. It is on your way, second door.'], ['tomasz', 'Retirement home: their own 75 and the 30 from the music school.'], ['bo', 'Sailmaker: 14 rolls, paid in cash, 11.20 EUR.'],
  ['bo', 'Two more, then I have a break.'], ['tomasz', 'Garden centre: they moved the entrance to the car park.'], ['leyla', 'The new entrance is on the map now.'], ['bo', 'Customs office: 26 rolls, left with the guard.'],
  ['bo', 'Shipyard canteen: 190 rolls. They counted twice, it was right both times.'], ['tomasz', 'Library café: 20 slices of apple cake.'], ['tomasz', 'Three stops left on my side.'], ['leyla', 'The bakery on the square rings: they are short of 40 rolls. Does anybody have some?'],
  ['bo', 'I have 25 spare ones.'], ['tomasz', 'And I have 18.'], ['leyla', 'That is enough. Bo, please go first.'], ['bo', 'Bakery on the square has 25 of them.'],
  ['tomasz', 'And my 18. They say thank you.'], ['tomasz', 'Dental practice: 12 rolls, at the reception.'], ['bo', 'Lighthouse: 8 rolls, and a very long staircase.'], ['tomasz', 'Last one, the riding school. 36 rolls and a bag of old bread for the horses.'],
  ['bo', 'All done on the harbour side at 10:35.'], ['tomasz', 'Me too. 31 of 31.'], ['leyla', 'Thank you both. 64 crates are back, 5 are missing at the market hall.'], ['bo', 'I bring those five tomorrow.'],
]
/** Minutes since the first one: who goes on writing does it at once, others when they get there. */
const minutes = drive.map(() => 0)
for (let nth = 1; nth < drive.length; nth++) minutes[nth] = minutes[nth - 1]! + (drive[nth]![0] === drive[nth - 1]![0] ? 1 : 3 + (nth * 5) % 7)
const begun = Date.now() - (minutes[31]! + 4) * 60_000
const page = (from: number, to: number): Message[] => drive.slice(from, to).map(([who, words], nth) => ({ id: `p${from + nth}`, from: who, at: new Date(begun + minutes[from + nth]! * 60_000).toISOString(), text: words }))
/** Read so far; the first ones are earlier pages, the last ones come in. */
const [loaded, there] = [ref(16), ref(32)]
const long = computed(() => [...page(loaded.value, 32), ...late.value])
const late = ref<Message[]>([])
const older = ref<'more' | 'loading' | 'failed' | undefined>('more')
let refused = false
function loadOlder() {
  older.value = 'loading'
  later(900, () => {
    // The second page fails once, so that the way back shows.
    if (loaded.value === 8 && !refused) {
      refused = true
      older.value = 'failed'
      return
    }
    loaded.value -= 8
    older.value = loaded.value > 0 ? 'more' : undefined
  })
}
function arrive(many: number) {
  for (let nth = 0; nth < many; nth++) later(nth * 120, () => {
    if (there.value === drive.length) return
    late.value = [...late.value, { ...page(there.value, there.value + 1)[0]!, at: new Date().toISOString() }]
    there.value += 1
  })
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
/** The refused one is changed where it stands: what is being written below stays as it is. */
const recalled = ref<string>()
const again = ref('')
const office = computed(() => edit(fates.value, recalled.value ?? '', { state: undefined, error: undefined }))
function recall(id: string) {
  recalled.value = id
  again.value = fates.value.find((message) => message.id === id)!.text
}
function endRecall() {
  recalled.value = undefined
  desk.value?.focus()
}
function sendChanged({ text }: ComposerMessage) {
  const id = recalled.value!
  endRecall()
  fates.value = edit(fates.value, id, { text })
  sendAgain(id)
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
      <MessageList ref="morning" :messages="round" :author-of="authorOf" me="ines" label="Messages in Morning round" :new-from="newFrom" :typing="typing" @read="newFrom = undefined" @leave="writer?.focus()">
        <template #text="{ message }">
          <Composer v-if="editing === message.id" v-model="changed" label="Change the message" name="change" editing autofocus :send="save" @cancel="endEdit" />
          <template v-else><button v-if="message.answers" type="button" class="quote" @click="morning?.show(message.answers)"><Icon name="reply" size="sm" /><span>{{ quoted(message.answers) }}</span></button>{{ message.text }}</template>
        </template>
        <template #extras="{ message }">
          <ReactionBar v-if="!message.deletedAt" class="under" :reactions="message.reactions ?? []" action="toggleReaction" @toggle="react(message, $event)" />
          <Button v-else-if="removed?.id === message.id" size="sm" class="under" @click="putBack">Undo</Button>
        </template>
        <template #actions="{ message }"><template v-if="editing !== message.id">
          <Button size="sm" variant="ghost" label="Answer" @click="answer(message)"><template #icon><Icon name="reply" /></template></Button>
          <ReactionPicker v-if="!message.reactions?.length" action="toggleReaction" @pick="react(message, $event)" />
          <CopyButton :value="message.text" size="sm" icon-only />
          <template v-if="message.from === 'ines'">
            <Button size="sm" variant="ghost" label="Edit" data-action="editMessage" @click="startEdit(message)"><template #icon><Icon name="pencil" /></template></Button>
            <Button size="sm" variant="ghost" label="Delete" data-action="deleteMessage" @click="remove(message)"><template #icon><Icon name="trash" /></template></Button>
          </template>
        </template></template>
      </MessageList>
      <Composer ref="writer" class="foot" label="Message Morning round" :send="send" action="sendMessage" @last="editLast">
        <template #above>
          <div v-if="answering" class="answers"><Icon name="reply" size="sm" /><p>{{ quoted(answering) }}</p><Button size="sm" variant="ghost" label="Do not answer this one" @click="answering = undefined; writer?.focus()"><template #icon><Icon name="x" /></template></Button></div>
        </template>
      </Composer>
    </div>
  </section>

  <section>
    <h2>Reading further up while more comes in</h2>
    <p class="tools"><Button size="sm" :disabled="there === drive.length" @click="arrive(1)">One more comes in</Button><Button size="sm" :disabled="there === drive.length" @click="arrive(20)">All of them</Button></p>
    <div class="window">
      <MessageList :messages="long" :author-of="authorOf" me="ines" label="Messages of the drivers" :older="older" @older="loadOlder">
        <template #start><div class="start"><strong>Drivers</strong><p>For everything that happens between the ramp and the last stop.</p></div></template>
      </MessageList>
    </div>
  </section>

  <section>
    <h2>Edited, deleted, not sent, waiting</h2>
    <div class="window">
      <MessageList :messages="office" :author-of="authorOf" me="ines" label="Messages of the office" @retry="sendAgain" @recall="recall" @leave="desk?.focus()">
        <template #text="{ message }">
          <Composer v-if="recalled === message.id" v-model="again" label="Change the message" name="again" editing autofocus :send="sendChanged" @cancel="endRecall" />
          <template v-else>{{ message.text }}</template>
        </template>
      </MessageList>
      <Composer ref="desk" class="foot" label="Message Office" :send="({ text }) => { fates = [...fates, say(new Date().toISOString(), 'ines', text)] }" />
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
.answers { display: flex; align-items: center; gap: var(--ui-space-2); padding-inline-start: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.answers > p { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.quote { display: flex; align-items: center; gap: var(--ui-space-2); max-width: 100%; min-height: 1.5rem; padding: 0; border: 0; background: none; color: var(--ui-muted); font-size: var(--ui-text-sm); text-align: start; }
.quote > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@media (hover: hover) { .quote:hover { color: var(--ui-ink); } }
@media (pointer: coarse) { .quote { min-height: var(--ui-touch-min); } }
.under { margin-block-start: var(--ui-space-1); }
.start { padding: var(--ui-space-6) var(--ui-space-5) var(--ui-space-4); }
.start > p { max-width: 50ch; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.tools { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); margin-block-end: var(--ui-space-3); }
</style>
