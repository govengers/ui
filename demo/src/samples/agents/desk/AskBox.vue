<script setup lang="ts">
// A question about a run beside what it asks for: answered here, while the request stays where it is. The
// conversation is one of the chat, where it goes on with room for its sources.
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import AgentReplies from '../../../../../ui/blocks/AgentDock/AgentReplies.vue'
import Composer from '../../../../../ui/blocks/Composer/Composer.vue'
import { accepted, useAct } from '../act'
import { useLines } from '../chat/lines'
import TalkAnswer from '../chat/TalkAnswer.vue'
import { useWays } from '../chat/ways'
import type { Agent, Run } from '../model'
import { isAnswering, pathOf } from '../rules/chat'
import { questionsOf } from '../rules/reply'
import { useStore } from '../store'

const props = defineProps<{ run: Run; agent: Agent }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const { state, lostSince } = useStore()
const { act } = useAct()
const { toThread } = useWays()
const box = useTemplateRef<HTMLElement>('box')
const field = useTemplateRef<InstanceType<typeof Composer>>('field')

const thread = computed(() => state.value.threads.find((each) => each.run === props.run.id))
const lines = useLines(() => (thread.value === undefined ? [] : pathOf(state.value, thread.value.id)), () => state.value)
const answering = computed(() => thread.value !== undefined && isAnswering(state.value, thread.value.id))

const ask = (text: string): Promise<void> => accepted(act('askRun', { run: props.run.id, text }))
const refused = ref<{ of: string; why: string }>()
async function say(text: string): Promise<void> {
  const why = await act('askRun', { run: props.run.id, text })
  refused.value = why === null ? undefined : { of: text, why: why.text }
  if (why === null) toField()
}
/** Writing goes on there; the keyboard of a touch screen stays away until somebody asks for it. */
const toField = (): void => { if (!matchMedia('(pointer: coarse)').matches) field.value?.focus() }

const toEnd = async (): Promise<void> => {
  await nextTick()
  box.value?.scrollIntoView({ block: 'end' })
}
onMounted(() => { toField(); void toEnd() })
// What was answered here has been read when the conversation is opened in the chat.
watch(() => !answering.value && lines.value.length > 0, (whole) => { if (whole) void act('readThread', { thread: thread.value!.id }) }, { immediate: true })
watch(() => lines.value.length, toEnd)
// The words of an answer come in one after the other: it stays in sight for whoever is at its end, and
// leaves whoever has scrolled up where they are.
watch(() => lines.value.at(-1), () => {
  const scroller = box.value?.parentElement
  if (scroller && scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 80) void toEnd()
})
</script>

<template>
  <section ref="box" class="ask" :aria-label="t('agents.desk.ask.title', { agent: agent.name })">
    <header>
      <h3>{{ t('agents.desk.ask.title', { agent: agent.name }) }}</h3>
      <Button v-if="thread" variant="ghost" size="sm" :to="toThread(thread.id)">{{ t('agents.desk.ask.chat') }}</Button>
      <Button variant="ghost" size="sm" :label="t('agents.desk.ask.close')" @click="emit('close')"><template #icon><Icon name="x" /></template></Button>
    </header>
    <div v-if="thread && lines.length > 0" class="talk" role="log">
      <template v-for="line in lines" :key="line.id">
        <TalkAnswer v-if="line.from === agent.id" :line="line" :thread="thread" :reading="false" @said="toField" />
        <p v-else class="question">{{ line.text }}</p>
      </template>
    </div>
    <AgentReplies v-else :texts="questionsOf(run)" :refused="refused" @say="say" />
    <Composer
      ref="field" :label="t('agents.desk.ask.title', { agent: agent.name })" :send="({ text }) => ask(text)" action="askRun" :answering="answering" :stop="() => act('cancelAnswer', { thread: thread!.id })" stop-action="cancelAnswer"
      :offline="lostSince !== null" :draft-key="`tillerway.ask.${run.id}`"
    />
  </section>
</template>

<style scoped>
.ask { scroll-margin-block-end: var(--ui-space-6); margin-block-start: var(--ui-space-8); padding-block-start: var(--ui-space-4); border-block-start: var(--ui-border-width) solid var(--ui-divider); display: grid; gap: var(--ui-space-4); max-inline-size: 46rem; }
header { display: flex; align-items: center; gap: var(--ui-space-1); }
h3 { margin: 0; margin-inline-end: auto; font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
.talk { display: grid; gap: var(--ui-space-4); }
.question { justify-self: end; margin: 0; max-inline-size: 85%; padding: var(--ui-space-2) var(--ui-space-3); border-radius: var(--ui-radius-control); background: var(--ui-surface-2); overflow-wrap: anywhere; }
</style>
