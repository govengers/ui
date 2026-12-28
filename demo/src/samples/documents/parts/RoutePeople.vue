<script setup lang="ts">
// Who decides, one step after the other: who has, with what they said, whose turn it is, who comes next.
import { useI18n } from 'vue-i18n'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { stepMarks } from '../marks'
import { personOf } from '../model/people'
import { useWords } from '../words'
import type { ShownRoute, ShownStep } from '../world'

defineProps<{ route: ShownRoute }>()
const { t } = useI18n()
const words = useWords()

type Line = { id: string; name: string; state: ShownStep['state']; at?: string; comment?: string | undefined }
/** One line for each person: two in one step may stand differently. */
const linesOf = (step: ShownStep): Line[] => step.people.map((person): Line => {
  const decision = step.decisions.find(({ by }) => by === person.id)
  const name = words.value.person(person)
  if (decision === undefined) return { id: person.id, name, state: step.state === 'done' ? 'next' : step.state }
  return { id: person.id, name, state: decision.answer === 'approved' ? 'done' : 'sentBack', at: decision.at, comment: decision.comment }
})
</script>

<template>
  <ol class="route">
    <template v-for="(step, index) in route.steps" :key="index">
      <li v-for="line in linesOf(step)" :key="line.id" :data-state="line.state" :aria-current="line.state === 'now' ? 'step' : undefined">
        <span class="mark" :data-tone="stepMarks[line.state].tone"><Icon :name="stepMarks[line.state].icon" /></span>
        <div class="who">
          <p><span class="name">{{ line.name }}</span> <span class="when">{{ line.state === 'sentBack' ? `${t(stepMarks.sentBack.word)}, ${words.since(line.at!)}` : line.at ? words.since(line.at) : t(stepMarks[line.state].word) }}</span><span v-if="line.state === 'done'" class="ui-visually-hidden">, {{ t(stepMarks[line.state].word) }}</span></p>
          <p v-if="line.comment" class="comment">{{ line.comment }}</p>
          <p v-if="step.handedFrom && line.state === 'now'" class="comment">{{ personOf(step.handedFrom.person).name }}: {{ step.handedFrom.reason }}</p>
        </div>
      </li>
    </template>
  </ol>
</template>

<style scoped>
.route { display: grid; margin: 0; padding: 0; list-style: none; }
li { position: relative; display: grid; grid-template-columns: 1.25rem minmax(0, 1fr); gap: var(--ui-space-2); padding-block-end: var(--ui-space-3); }
li:last-child { padding-block-end: 0; }
/* The way from one to the next. */
li:not(:last-child)::before { content: ""; position: absolute; inset-block: 1.5rem .125rem; inset-inline-start: calc(.625rem - .5px); border-inline-start: 1px solid var(--ui-border); }
.mark { display: grid; place-items: center; block-size: 1.5em; color: var(--ui-muted); }
.mark[data-tone="success"] { color: var(--ui-success); }
.mark[data-tone="accent"] { color: var(--ui-accent); }
.mark[data-tone="warning"] { color: var(--ui-warning); }
p { margin: 0; }
.when { color: var(--ui-muted); }
[data-state="now"] .name { font-weight: var(--ui-weight-strong, 600); }
[data-state="next"] .name { color: var(--ui-ink-2); }
.comment { color: var(--ui-ink-2); text-wrap: pretty; }
</style>
