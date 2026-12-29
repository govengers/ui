<script setup lang="ts">
import { ref } from 'vue'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import ReactionBar from './ReactionBar.vue'
import ReactionPicker from './ReactionPicker.vue'
import type { Reaction, ReactionMark } from './reactions'

/** What the server would do with a press: set the reader's own, or take it back. */
function pressed(reactions: Reaction[], mark: string): Reaction[] {
  const there = reactions.find((reaction) => reaction.mark === mark)
  if (!there) return [...reactions, { mark, names: [], mine: true }]
  return reactions.map((reaction) => (reaction === there ? { ...reaction, mine: !reaction.mine } : reaction)).filter((reaction) => reaction.mine || reaction.names.length > 0)
}

const notice = ref<Reaction[]>([
  { mark: 'agree', names: ['Leyla Sandkamp', 'Tomasz Wrona', 'Bo Li'], mine: true },
  { mark: 'onIt', names: ['Bo Li'] },
  { mark: 'moved mine', names: ['Tomasz Wrona'] },
])
function colleague() {
  notice.value = notice.value.map((reaction) => (reaction.mark === 'onIt' ? { ...reaction, names: [...new Set([...reaction.names, 'Amira Tolan'])] } : reaction))
}

const none = ref<Reaction[]>([])

const votes: readonly ReactionMark[] = [
  { value: 'mon', label: 'Monday' },
  { value: 'tue', label: 'Tuesday' },
  { value: 'later', label: 'After the holidays' },
]
const poll = ref<Reaction[]>([{ mark: 'mon', names: ['Leyla Sandkamp', 'Bo Li'] }, { mark: 'later', names: ['Tomasz Wrona'], mine: true }])

const closed: readonly Reaction[] = [{ mark: 'thanks', names: ['Leyla Sandkamp', 'Tomasz Wrona', 'Bo Li', 'Amira Tolan', 'Aleksandra Wiśniewska-Kowalczyk'] }, { mark: 'wellDone', names: ['Bo Li'], mine: true }]
</script>

<template>
  <section>
    <h2>Answers to a notice</h2>
    <article class="note">
      <h3>The ovens stand still on Friday from 13:00</h3>
      <p>The yearly service takes until about 17:00. Whatever has to be baked for Saturday goes in before noon. Please say here if that does not work for you.</p>
      <ReactionBar :reactions="notice" action="toggleReaction" @toggle="notice = pressed(notice, $event)" />
    </article>
    <p class="aside"><Button size="sm" @click="colleague">Amira reacts, too</Button></p>
  </section>

  <section>
    <h2>The first one to react</h2>
    <article class="note">
      <p>The new price list is in the folder, valid from 01.02.</p>
      <ReactionBar v-if="none.length > 0" :reactions="none" action="toggleReaction" @toggle="none = pressed(none, $event)" />
      <ReactionPicker v-else action="toggleReaction" @pick="none = pressed(none, $event)">
        <template #trigger="{ toggle, expanded }"><Button size="sm" v-bind="expanded" @click="toggle"><template #icon><Icon name="face-slightly-smiling-plus" /></template>React</Button></template>
      </ReactionPicker>
    </article>
  </section>

  <section>
    <h2>Marks of your own: a quick vote</h2>
    <article class="note">
      <p>When do we count the stock?</p>
      <ReactionBar :reactions="poll" :marks="votes" :words="false" action="vote" @toggle="poll = pressed(poll, $event)" />
    </article>
  </section>

  <section>
    <h2>Closed: only to read</h2>
    <article class="note">
      <p>31 of 31 stops done by 08:40. Thank you, that was the earliest Monday this year.</p>
      <ReactionBar :reactions="closed" readonly />
    </article>
  </section>
</template>

<style scoped>
.note { display: grid; justify-items: start; gap: var(--ui-space-3); max-width: 40rem; padding: var(--ui-space-5); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface); }
.note h3 { font-size: var(--ui-text-lg); }
.aside { margin-block-start: var(--ui-space-3); }
</style>
