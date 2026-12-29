<script setup lang="ts">
// Where one writes to the agent. `@` hands the conversation to another agent or takes a run or a source
// along, `/` does something with it. Where nobody can write it says why, and what can be done about it.
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import Composer from '../../../../../ui/blocks/Composer/Composer.vue'
import type { ComposerChip, ComposerMessage, ComposerTrigger } from '../../../../../ui/blocks/Composer/composer'
import { accepted, useAct } from '../act'
import type { About, Agent, Thread } from '../model'
import { useWords } from '../parts/words'
import { hasBroken, isAnswering, isMine, pathOf } from '../rules/chat'
import { canStart } from '../rules/runs'
import { get } from '../rules/tables'
import { useStore } from '../store'
import { useAlong } from './along'
import type { Chat } from './useChat'

const props = defineProps<{ thread: Thread; agent: Agent; chat: Chat }>()
const emit = defineEmits<{ /** Up in the empty field. */ last: []; /** Make a task of this. */ task: [text: string] }>()
const { t } = useI18n()
const router = useRouter()
const { state, lostSince } = useStore()
const { act } = useAct()
const { name, when } = useWords()
const field = useTemplateRef<InstanceType<typeof Composer>>('field')
const text = ref('')
const draft = `tillerway.${props.thread.id}`
const chips = useAlong(draft)

const answering = computed(() => isAnswering(state.value, props.thread.id))
const mine = computed(() => isMine(state.value, props.thread))
const closed = computed(() => (!mine.value ? t('agents.chat.field.theirs', { name: name(props.thread.people[0] ?? null) }) : props.agent.paused === null ? undefined : t('agents.chat.field.paused', { name: props.agent.name, when: when(props.agent.paused.at) })))

/** A chip carries what the message is about: `run:R-2419`. */
const chipFor = (kind: About['kind'], id: string, label: string, icon: ComposerChip['icon']): ComposerChip => ({ id: `${kind}:${id}`, label, icon })
const take = (chip: ComposerChip): void => { if (!chips.value.some(({ id }) => id === chip.id)) chips.value = [...chips.value, chip] }
const path = computed(() => pathOf(state.value, props.thread.id))
/** The last answer, if there is something to keep. */
const keepable = computed(() => path.value.filter(({ message }) => message.from === props.agent.id && message.state === 'done' && message.opens === null && message.request === null).at(-1)?.message)
const question = computed(() => path.value.filter(({ message }) => message.from !== props.agent.id).at(-1)?.message.text ?? props.thread.title)

const triggers = computed<ComposerTrigger[]>(() => [
  { sign: '@', label: t('agents.chat.field.at'), icon: 'at-sign', options: [
    ...state.value.agents.filter((each) => each.id !== props.agent.id && canStart(each)).map((each) => ({ value: each.id, label: each.name, icon: each.icon, hint: t('agents.chat.field.hand') })),
    ...props.agent.reads.map((id) => get(state.value, 'sources', id)).map((each) => ({ value: each.id, label: each.name, icon: 'book' as const, hint: each.place, run: () => take(chipFor('source', each.id, each.name, 'book')) })),
    ...state.value.runs.slice(-15).reverse().map((each) => ({ value: each.id, label: each.title, icon: 'corner-down-right' as const, hint: each.id, run: () => take(chipFor('run', each.id, each.title, 'corner-down-right')) })),
  ] },
  { sign: '/', label: t('agents.chat.field.do'), first: true, options: [
    ...(keepable.value ? [{ value: 'document', label: t('agents.chat.do.keep'), hint: t('agents.chat.do.keepHint'), icon: 'file-text' as const, run: () => { void keep(keepable.value!.id) } }] : []),
    { value: 'agent', label: t('agents.chat.do.hand'), hint: t('agents.chat.do.handHint'), icon: 'bot', run: () => field.value?.insert('@') },
    { value: 'task', label: t('agents.chat.do.task'), hint: t('agents.chat.do.taskHint'), icon: 'plus', run: () => emit('task', question.value) },
  ] },
])
async function keep(message: string): Promise<void> {
  if (await act('keepAnswer', { message }) === null) await router.push(props.chat.toDocument(state.value.docs.at(-1)!.id))
}

const send = ({ text: words, chips: along }: ComposerMessage): Promise<void> => accepted(act('sendMessage', {
  thread: props.thread.id, text: words, about: along.map(({ id }) => { const [kind, ...rest] = id.split(':'); return { kind: kind as About['kind'], id: rest.join(':') } }),
}))
/** The same question in a conversation of one's own. */
async function askAgain(): Promise<void> {
  if (await act('startThread', { agent: props.thread.agent, text: path.value[0]!.message.text }) === null) await router.push(props.chat.toThread(state.value.threads.at(-1)!.id))
}
defineExpose({ focus: () => field.value?.focus() })
</script>

<template>
  <Composer
    ref="field" v-model="text" v-model:chips="chips" :label="t('agents.chat.field.ask', { agent: agent.name })" :send="send" action="sendMessage" :answering="answering" :hold="hasBroken(state, thread.id)" :stop="() => act('cancelAnswer', { thread: thread.id })" stop-action="cancelAnswer"
    :offline="lostSince !== null" :triggers="triggers" :draft-key="draft" :closed="closed" @last="emit('last')"
  >
    <template #closed>
      <Button v-if="!mine" data-action="startThread" @click="askAgain">{{ t('agents.chat.field.askAgain') }}</Button>
      <Button v-else data-action="pauseAgent" @click="act('pauseAgent', { agent: agent.id, paused: false })">{{ t('agents.chat.field.resume') }}</Button>
    </template>
  </Composer>
</template>
