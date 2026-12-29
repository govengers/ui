<script setup lang="ts">
import { computed, onMounted, ref, type Ref } from 'vue'
import SwipeRow from './SwipeRow.vue'
import Avatar from '../Avatar/Avatar.vue'
import Button from '../Button/Button.vue'
import Dialog from '../Dialog/Dialog.vue'
import EmptyState from '../EmptyState/EmptyState.vue'
import Toast from '../Toast/Toast.vue'
import { provideUndo } from '../undo'
import { vWithin } from '../rows'

// What is answered is gone at once and can be taken back, each for itself. The site has a host for toasts already.
const { change } = provideUndo()
const alone = !new URLSearchParams(location.search).has('example')

// A small theatre, two hours before the doors open: what waits for the stage manager.
interface Note { id: string; from: string; text: string; time: string }
const notes: Note[] = [
  { id: 'light', from: 'Ilse Marwede', text: 'Lamp 14 is out. I can change it before the doors open if I get the ladder.', time: '17:42' },
  { id: 'props', from: 'Joon Pak', text: 'The letter for act two is missing from the prop table.', time: '17:31' },
  { id: 'cast', from: 'Nadia Orlov', text: 'My train is late, I am at the theatre at 18:20 and need ten minutes for the wig.', time: '17:18' },
  { id: 'house', from: 'Front of house', text: 'A school class of 28 comes tonight, rows 6 and 7. They have to leave at 21:45.', time: '16:55' },
  { id: 'sound', from: 'Ruben Castel', text: 'Microphone 3 has a new battery and a new cable.', time: '16:40' },
]
const state = ref<Record<string, 'done' | 'later'>>({})
const waiting = computed(() => notes.filter(({ id }) => !state.value[id]))
const count = (what: 'done' | 'later') => Object.values(state.value).filter((now) => now === what).length
function set({ id, from }: Note, now: 'done' | 'later') {
  return change({
    text: now === 'done' ? `${from}: done` : `${from}: later`,
    do: () => void (state.value = { ...state.value, [id]: now }),
    undo: () => void delete state.value[id],
  })
}

// One way only, and the answer of a server that is waited for.
const parcels = ref([
  { what: 'Two bolts of black velvet', from: 'By courier at 14:10, 2 parcels' },
  { what: 'Gel sheets, amber', from: 'By post at 11:35, 1 parcel' },
  { what: 'Fog fluid, 5 l', from: 'By courier at 14:10, 1 canister' },
])
/** Why, for each of them: it stands there until that one is tried again. */
const refused = ref<Record<string, string>>({})
const pause = () => new Promise((done) => setTimeout(done, 700))
async function book(parcel: string) {
  delete refused.value[parcel]
  await pause()
  if (parcel.startsWith('Fog')) throw new Error('Fog fluid is signed for by the fire officer, not here.')
  parcels.value = parcels.value.filter(({ what }) => what !== parcel)
}

const requests = ref([
  { id: 'a', who: 'Ilse Marwede', what: 'Overtime on Friday, 3 h' },
  { id: 'b', who: 'Joon Pak', what: 'A day off, Mon 18.01.' },
])
/** Takes one out of a list, and puts it back where it was, whatever happened to the others meanwhile. */
function takeOut<T>(list: Ref<T[]>, one: T, text: string) {
  const at = list.value.indexOf(one)
  return change({ text, do: () => void (list.value = list.value.filter((other) => other !== one)), undo: () => void (list.value = [...list.value.slice(0, at), one, ...list.value.slice(at)]) })
}
type Request = (typeof requests.value)[number]
const answer = (request: Request, word: string) => takeOut(requests, request, `${word}: ${request.who}, ${request.what}`)

// Later, and until when: the row stays aside while it is asked, and comes back when nothing is chosen.
interface Call { who: string; what: string }
const calls = ref<Call[]>([
  { who: 'Costume rental Behrends', what: 'Two tailcoats are due back on Tuesday' },
  { who: 'Piano tuner', what: 'Can come tomorrow at 08:30 or on Thursday' },
])
const times = [{ word: 'In half an hour', at: '18:15' }, { word: 'In the interval', at: '20:10' }, { word: 'After the show', at: '21:45' }]
const asked = ref<{ call: Call; answer: () => void }>()
const settle = (call: Call, text: string) => takeOut(calls, call, text)
const askWhen = (call: Call) => new Promise<void>((answer) => { asked.value = { call, answer } })
function until(at: string) {
  const { call } = asked.value!
  void settle(call, `${call.who}: again at ${at}`)
  close()
}
function close() {
  asked.value?.answer()
  asked.value = undefined
}

// What a finger sees, held still.
const still = ref<HTMLElement | null>(null)
onMounted(() => {
  const [half, far, back] = still.value!.querySelectorAll<HTMLElement>('.ui-swipe-row')
  for (const [row, side, isFar, x] of [[half, 'right', false, '4.5rem'], [far, 'right', true, '9rem'], [back, 'left', true, '-9rem']] as const) {
    Object.assign(row!.dataset, { side, far: String(isFar) })
    row!.querySelector<HTMLElement>('.ui-swipe-row__face')!.style.translate = `${x} 0`
  }
})
</script>

<template>
  <section>
    <h2>Two hours before the doors open</h2>
    <div class="list">
      <TransitionGroup v-if="waiting.length > 0" v-within tag="ul" name="ui-list" class="rows" aria-label="Waits for you" @before-leave="($event as HTMLElement).inert = true">
        <SwipeRow
          v-for="note in waiting" :key="note.id" :label="note.from"
          :right="{ label: 'Done', icon: 'check', run: () => set(note, 'done') }" :left="{ label: 'Later', icon: 'clock', run: () => set(note, 'later') }"
        >
          <div class="note"><Avatar :name="note.from" /><div><strong>{{ note.from }}</strong><p>{{ note.text }}</p></div></div>
          <template #end><time>{{ note.time }}</time></template>
        </SwipeRow>
      </TransitionGroup>
      <EmptyState v-else kind="all-clear" title="Nothing waits for you" description="The doors open at 19:00." />
      <p v-if="waiting.length < notes.length" class="after">{{ count('done') }} done, {{ count('later') }} for later</p>
    </div>
  </section>
  <section>
    <h2>Under a finger: not yet, far enough, the other way</h2>
    <ul ref="still" class="rows list" inert>
      <SwipeRow v-for="{ id, from, text, time } in notes.slice(1, 4)" :key="id" :label="from" :right="{ label: 'Done', icon: 'check', run: () => undefined }" :left="{ label: 'Later', icon: 'clock', run: () => undefined }">
        <div class="note"><Avatar :name="from" /><div><strong>{{ from }}</strong><p>{{ text }}</p></div></div>
        <template #end><time>{{ time }}</time></template>
      </SwipeRow>
    </ul>
  </section>
  <section>
    <h2>One action, and a server that may say no</h2>
    <div class="list">
      <TransitionGroup v-within tag="ul" name="ui-list" class="rows" aria-label="Parcels at the stage door" @before-leave="($event as HTMLElement).inert = true">
        <SwipeRow v-for="{ what, from } in parcels" :key="what" :label="what" :right="{ label: 'Received', icon: 'package', run: () => book(what) }" @refused="refused[what] = ($event as Error).message"><strong>{{ what }}</strong><p>{{ from }}</p><p v-if="refused[what]" class="why" role="alert">{{ refused[what] }}</p></SwipeRow>
      </TransitionGroup>
    </div>
  </section>
  <section>
    <h2>Later, and until when</h2>
    <div class="list">
      <TransitionGroup v-if="calls.length > 0" v-within tag="ul" name="ui-list" class="rows" aria-label="Calls to make" @before-leave="($event as HTMLElement).inert = true">
        <SwipeRow
          v-for="call in calls" :key="call.who" :label="call.who"
          :right="{ label: 'Called', icon: 'check', run: () => settle(call, `${call.who}: called`) }" :left="{ label: 'Later', icon: 'clock', run: () => askWhen(call) }"
        ><strong>{{ call.who }}</strong><p>{{ call.what }}</p></SwipeRow>
      </TransitionGroup>
      <EmptyState v-else kind="all-clear" title="No calls left" />
      <Dialog :model-value="asked !== undefined" title="Bring it back" :description="asked?.call.who" size="sm" @close="close">
        <div class="times"><Button v-for="{ word, at } in times" :key="at" block @click="until(at)">{{ word }}, {{ at }}</Button></div>
      </Dialog>
    </div>
  </section>
  <section>
    <h2>Yes or no, and no is red</h2>
    <div class="list">
      <TransitionGroup v-within tag="ul" name="ui-list" class="rows" aria-label="Requests" @before-leave="($event as HTMLElement).inert = true">
        <SwipeRow
          v-for="request in requests" :key="request.id" :label="request.who"
          :right="{ label: 'Approve', icon: 'check', run: () => answer(request, 'Approved') }" :left="{ label: 'Decline', icon: 'x', tone: 'danger', run: () => answer(request, 'Declined') }"
        ><strong>{{ request.who }}</strong><p>{{ request.what }}</p></SwipeRow>
      </TransitionGroup>
    </div>
  </section>
  <Toast v-if="alone" />
</template>

<style scoped>
.list { max-width: 40rem; }
.rows { position: relative; margin: 0; padding: 0; background: var(--ui-card-ground); border: var(--ui-border-width) solid var(--ui-card-line); border-radius: var(--ui-radius-card); overflow: clip; }
.rows > * + * { border-block-start: var(--ui-border-width) solid var(--ui-border); }
.note { display: flex; gap: var(--ui-space-3); }
.note > div { min-width: 0; }
.rows strong { font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); }
.rows p { color: var(--ui-muted); font-size: var(--ui-text-sm); text-wrap: pretty; }
.rows .why { margin-block-start: var(--ui-space-1); color: var(--ui-danger); }
.rows time { color: var(--ui-muted); font-size: var(--ui-text-xs); }
.times { display: grid; gap: var(--ui-space-2); }
.after { display: flex; align-items: center; gap: var(--ui-space-2); min-height: var(--ui-control-h); margin-block-start: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
