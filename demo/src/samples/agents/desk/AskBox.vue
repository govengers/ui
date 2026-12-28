<script setup lang="ts">
// A question about the run beside the request, answered here; the request stays where it is.
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'
import { useAct, type Refused } from '../act'
import { isAnswering } from '../commands/chat'
import type { Agent, Run } from '../model'
import { find } from '../rules/tables'
import { useStore } from '../store'

const props = defineProps<{ run: Run; agent: Agent }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const { state } = useStore()
const { act } = useAct()
const text = ref('')
const error = ref<Refused | null>(null)
const box = useTemplateRef<HTMLElement>('box')

const thread = computed(() => state.value.threads.find((each) => each.title === `About ${props.run.title}`))
const messages = computed(() => state.value.messages.filter((each) => each.thread === thread.value?.id))
const answering = computed(() => thread.value !== undefined && isAnswering(state.value, thread.value.id))
/** As much of an answer as has come in. */
const shown = (words: number, all: string): string => all.split(' ').slice(0, words).join(' ')

async function ask(): Promise<void> {
  error.value = await act('askRun', { run: props.run.id, text: text.value })
  if (error.value === null) text.value = ''
}
const toEnd = async (): Promise<void> => {
  await nextTick()
  box.value?.scrollIntoView({ block: 'end' })
}
onMounted(() => { box.value?.querySelector('input')?.focus(); void toEnd() })
watch(() => messages.value.length, toEnd)
// The words of an answer come in one after the other: it stays in sight for whoever is at its end, and
// leaves whoever has scrolled up where they are.
watch(() => messages.value.at(-1)?.words, () => {
  const scroller = box.value?.parentElement
  if (scroller && scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 80) void toEnd()
})
</script>

<template>
  <section ref="box" class="ask">
    <h3>{{ t('agents.desk.ask.title', { agent: agent.name }) }}<Button variant="ghost" size="sm" :label="t('agents.desk.ask.close')" @click="emit('close')"><template #icon><Icon name="x" /></template></Button></h3>
    <div v-if="messages.length > 0" class="talk" role="log">
      <div v-for="message in messages" :key="message.id" :class="message.from === agent.id ? 'answer' : 'question'" :aria-busy="message.state === 'thinking' || message.state === 'writing'">
        <p v-if="message.state === 'thinking'" class="reading">{{ message.steps[0] ?? t('agents.desk.ask.reading') }}</p>
        <p v-else>{{ message.from === agent.id ? shown(message.words, message.text) : message.text }}</p>
        <ol v-if="message.state === 'done' && message.cites.length > 0" class="cites"><li v-for="cite in message.cites" :key="cite.n" :value="cite.n">{{ cite.quote }} <span>{{ find(state, 'sources', cite.source)?.name }}</span></li></ol>
      </div>
    </div>
    <form novalidate @submit.prevent="ask">
      <Field :label="t('agents.desk.ask.title', { agent: agent.name })" hide-label :error="error?.text"><Input v-model="text" name="message" :placeholder="t(run.agent === 'refunds' ? 'agents.desk.ask.refund' : 'agents.desk.ask.any')" autocomplete="off" /></Field>
      <Button type="submit" data-action="askRun" :loading="answering">{{ t('agents.desk.ask.send') }}</Button>
    </form>
  </section>
</template>

<style scoped>
.ask { scroll-margin-block-end: var(--ui-space-6); margin-block-start: var(--ui-space-8); padding-block-start: var(--ui-space-4); border-block-start: var(--ui-border-width) solid var(--ui-divider); display: grid; gap: var(--ui-space-3); }
h3 { margin: 0; display: flex; align-items: center; justify-content: space-between; font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
.cites { margin: var(--ui-space-2) 0 0; padding: 0; list-style-position: inside; color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.cites li { list-style: none; }
.cites li::before { content: '[' attr(value) '] '; }
.cites span { color: var(--ui-muted); }
.talk { display: grid; gap: var(--ui-space-3); }
.talk p { margin: 0; max-inline-size: var(--ui-measure); }
.question { justify-self: end; padding: var(--ui-space-2) var(--ui-space-3); border-radius: var(--ui-radius-control); background: var(--ui-surface-2); }
.reading { color: var(--ui-muted); }
form { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--ui-space-2); align-items: start; }
</style>
