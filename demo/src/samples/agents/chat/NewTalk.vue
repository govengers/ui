<script setup lang="ts">
// The first question of a conversation: whom, what that agent is for and reads, and what others asked it.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import ValuePicker from '../../../../../ui/ValuePicker/ValuePicker.vue'
import AgentReplies from '../../../../../ui/blocks/AgentDock/AgentReplies.vue'
import Composer from '../../../../../ui/blocks/Composer/Composer.vue'
import type { ComposerMessage } from '../../../../../ui/blocks/Composer/composer'
import { accepted, useAct } from '../act'
import { useWords } from '../parts/words'
import { isMine } from '../rules/chat'
import { canStart } from '../rules/runs'
import { find, get } from '../rules/tables'
import { jobOf } from '../rules/words'
import { useStore } from '../store'
import type { Chat } from './useChat'

const props = defineProps<{ chat: Chat }>()
const { t } = useI18n()
const router = useRouter()
const { state, lostSince } = useStore()
const { act } = useAct()
const { when } = useWords()
/** The one that was asked last, unless the address names another. */
const last = [...state.value.threads].filter((each) => isMine(state.value, each)).sort((left, right) => right.at - left.at)[0]?.agent
/** Whom a question that has not gone out is for: the words are kept by the Composer. */
const chosen = 'tillerway.new.agent'
const waits = sessionStorage.getItem('ui-draft:tillerway.new') === null ? undefined : find(state.value, 'agents', sessionStorage.getItem(chosen))?.id
const id = ref<string | number | null>(props.chat.agent.value ?? waits ?? last ?? state.value.agents.find(canStart)?.id ?? state.value.agents[0]!.id)
const agent = computed(() => get(state.value, 'agents', String(id.value)))
watch(id, (now) => sessionStorage.setItem(chosen, String(now)), { immediate: true })
const agents = computed(() => state.value.agents.map((each) => {
  const rests = each.live === 0 ? t('agents.refused.notLive', { name: each.name }) : each.paused === null ? undefined : t('agents.chat.field.paused', { name: each.name, when: when(each.paused.at) })
  return { value: each.id, label: each.name, icon: each.icon, note: rests ?? jobOf(each.job), disabled: rests !== undefined }
}))
const reads = computed(() => agent.value.reads.map((each) => find(state.value, 'sources', each)!.name))

const field = useTemplateRef<InstanceType<typeof Composer>>('field')
const refused = ref<{ of: string; why: string }>()
const open = (): Promise<unknown> => router.push(props.chat.toThread(state.value.threads.at(-1)!.id))
/** A question that had to wait for the connection goes to the agent it was written to; after a reload that is the one who stands there again. */
async function send({ text, stamp }: ComposerMessage): Promise<void> {
  await accepted(act('startThread', { agent: typeof stamp === 'string' ? stamp : agent.value.id, text }))
  await open()
}
async function say(text: string): Promise<void> {
  const why = await act('startThread', { agent: agent.value.id, text })
  refused.value = why === null ? undefined : { of: text, why: why.text }
  if (why === null) await open()
}
</script>

<template>
  <section class="new">
    <PaneHead :title="t('agents.chat.new.title')" :level="1" />
    <div class="about">
      <div class="whom"><span id="whom">{{ t('agents.chat.new.ask') }}</span><ValuePicker v-model="id" outline name="agent" :label="t('agents.chat.new.agent')" :options="agents" @close="field?.focus()" /></div>
      <p>{{ jobOf(agent.job) }} {{ reads.length > 0 ? t('agents.chat.new.reads', { sources: reads.join(', ') }) : t('agents.chat.new.runs') }}</p>
      <section v-if="agent.questions.length > 0"><h2>{{ t('agents.chat.new.asked') }}</h2><AgentReplies :texts="agent.questions" :refused="refused" @say="say" /></section>
    </div>
    <div class="field"><Composer ref="field" :label="t('agents.chat.field.ask', { agent: agent.name })" :send="send" :stamp="agent.id" action="startThread" autofocus draft-key="tillerway.new" :offline="lostSince !== null" /></div>
  </section>
</template>

<style scoped>
.new { display: flex; flex-direction: column; block-size: 100%; min-block-size: 0; container-type: inline-size; }
.about, .field { inline-size: 100%; max-inline-size: calc(44rem + 2 * var(--ui-page-p)); margin-inline: auto; padding-inline: var(--ui-page-p); }
.about { display: grid; gap: var(--ui-space-4); min-block-size: 0; margin-block-start: auto; padding-block: var(--ui-space-6); overflow-y: auto; }
.field { margin-block-end: auto; padding-block-end: max(var(--ui-space-4), env(safe-area-inset-bottom, 0px)); }
.whom { display: flex; align-items: center; gap: var(--ui-space-2); font-size: var(--ui-text-lg); }
p { margin: 0; max-inline-size: var(--ui-measure); color: var(--ui-ink-2); }
h2 { margin: 0 0 var(--ui-space-2); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); color: var(--ui-muted); }
/* On a phone the field stands where the thumb and the keyboard are, as in the conversation that follows. */
@container (width < 40rem) { .field { margin-block-end: 0; } }
</style>
