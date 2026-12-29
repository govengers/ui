<script setup lang="ts">
// One conversation: who with, what was said, and the field to go on. Who asks and who answers stand opposite
// each other, and an agent that takes over begins with its name; where another person writes along, every message has one.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import CopyButton from '../../../../../ui/CopyButton/CopyButton.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Menu, { type MenuEntry } from '../../../../../ui/Menu/Menu.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import MessageList from '../../../../../ui/blocks/MessageList/MessageList.vue'
import type { MessageAuthor } from '../../../../../ui/blocks/MessageList/rows'
import { useAct } from '../act'
import type { Thread } from '../model'
import AgentMark from '../parts/AgentMark.vue'
import NewTask from '../parts/NewTask.vue'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { isMine } from '../rules/chat'
import { you } from '../rules/runs'
import { find, get } from '../rules/tables'
import { useStore, type Reading } from '../store'
import { isUnderWay, namedIn, useLines, type Line } from './lines'
import RenameDialog from './RenameDialog.vue'
import TalkAnswer from './TalkAnswer.vue'
import TalkField from './TalkField.vue'
import TalkWords from './TalkWords.vue'
import TrySwitch from './TrySwitch.vue'
import type { Chat } from './useChat'
import Verdict from './Verdict.vue'

const props = defineProps<{ thread: Thread; chat: Chat; reading: Reading }>()
const { t } = useI18n()
const router = useRouter()
const { state } = useStore()
const { act } = useAct()
const { name, time } = useWords()
const me = computed(() => you(state.value))
const agent = computed(() => get(state.value, 'agents', props.thread.agent))
const mine = computed(() => isMine(state.value, props.thread))
const isPerson = (id: string): boolean => find(state.value, 'people', id) !== undefined

const lines = useLines(() => props.chat.path.value, () => state.value)
const authorOf = (id: string): MessageAuthor => { const by = find(state.value, 'agents', id); return { name: name(id), ...(by ? { kind: 'agent' as const, icon: by.icon } : {}) } }
const opposite = computed(() => lines.value.every(({ from }) => from === me.value || !isPerson(from)))
const others = computed(() => props.thread.people.filter((id) => id !== me.value).map((id) => name(id)))
/** Those who have answered, in the order they came in, and the one that answers next. */
const agents = computed(() => [...new Set([...lines.value.map(({ from }) => from).filter((id) => !isPerson(id)), agent.value.id])])
/** There was more than one when it was opened: then the first has its name, too. One that comes in later moves nothing that is read already. */
const several = ref(false)
const named = computed(() => (opposite.value ? namedIn(lines.value, me.value, several.value) : new Set<string>()))

/** The first one that is new, as it was when the conversation was opened. */
const newFrom = ref<string>()
watch(() => props.thread.id, () => { several.value = agents.value.length > 1 }, { immediate: true })
watch(() => props.thread.id, () => { newFrom.value = lines.value.find(({ from, message }) => from !== me.value && (message.ended ?? message.at) > props.thread.seen && !isUnderWay({ now: message.state }))?.id }, { immediate: true })

function read(): void {
  newFrom.value = undefined
  void act('readThread', { thread: props.thread.id })
}

/** Where a search led to: the focus stays in the list, where the next one is one key away. */
const list = useTemplateRef<{ show(id: string, focus?: boolean): boolean }>('list')
watch([props.chat.at, () => props.reading.loading.value], async ([at]) => {
  await nextTick()
  if (at !== undefined) list.value?.show(at, false)
}, { immediate: true, flush: 'post' })

const editing = ref<string>()
const lastWords = computed(() => lines.value.filter(({ from }) => from === me.value).at(-1))
/** Whoever writes has read what stands above, and the answer to it is awaited, not news. */
watch(() => lastWords.value?.id, () => { newFrom.value = undefined })
function edit(id: string | undefined): void { if (mine.value && id !== undefined && lines.value.every((line) => !isUnderWay(line))) editing.value = id }
const field = useTemplateRef<InstanceType<typeof TalkField>>('field')
async function edited(open: boolean): Promise<void> {
  if (open) return
  editing.value = undefined
  await nextTick()
  field.value?.focus()
}

const renaming = ref(false)
const task = ref(false)
const taskText = ref('')
const menu = computed<MenuEntry[]>(() => [
  ...(props.thread.run === null ? [] : [{ label: t('agents.chat.menu.run'), icon: 'corner-down-right' as const, to: linkTo('runs.detail', { id: props.thread.run })! }]),
  { label: t('agents.chat.menu.rename'), icon: 'pencil', run: () => { renaming.value = true } },
  { label: t('agents.chat.menu.delete'), icon: 'trash', danger: true, action: 'deleteThread', run: remove },
])
const problem = ref<string>()
async function remove(): Promise<void> {
  problem.value = (await act('deleteThread', { thread: props.thread.id }))?.text
  if (problem.value === undefined) await router.push(props.chat.toList())
}
/** Writing goes on there; the keyboard of a touch screen stays away until somebody asks for it. */
const toField = (): void => { if (!matchMedia('(pointer: coarse)').matches) field.value?.focus() }
const isAsked = (line: Line): boolean => isPerson(line.from)
defineExpose({ focus: () => field.value?.focus(), toField })
</script>

<template>
  <section class="talk">
    <PaneHead :title="thread.title" :subtitle="[...others, ...agents.map(name)].join(', ')" :level="1">
      <template #lead><AgentMark :agent="agent" framed /></template>
      <template v-if="mine" #actions><Menu :items="menu" :label="t('agents.chat.menu.label')" /></template>
    </PaneHead>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <MessageList ref="list" class="messages" :marked="chat.at.value"
      :messages="reading.loading.value || reading.failed.value ? [] : lines" :author-of="authorOf" :label="thread.title" :me="me" :variant="opposite ? 'turns' : 'rows'" :place-key="`tillerway.${thread.id}`" :new-from="newFrom" :loading="reading.loading.value" :error="reading.failed.value ? t('agents.chat.failed') : undefined"
      @reload="reading.retry" @read="read" @seen="act('readThread', { thread: thread.id })" @leave="field?.focus()"
    >
      <template #text="{ message: line }">
        <TalkWords v-if="isAsked(line)" :message="line.message" :editing="editing === line.id" @update:editing="edited" />
        <template v-else>
          <p v-if="named.has(line.id)" class="who"><Icon :name="get(state, 'agents', line.from).icon" size="sm" /><strong>{{ name(line.from) }}</strong> <time :datetime="line.at">{{ time(line.message.at) }}</time></p>
          <TalkAnswer :line="line" :thread="thread" :opened="chat.opened.value" :reading="!mine" @said="toField" />
        </template>
      </template>
      <template #extras="{ message: line }"><TrySwitch v-if="mine && line.tries.length > 1" :tries="line.tries" :shown="line.id" /></template>
      <template #actions="{ message: line }">
        <template v-if="line.from === me && mine"><Button v-if="editing !== line.id" size="sm" variant="ghost" data-action="editMessage" :label="t('agents.chat.edit.start')" @click="edit(line.id)"><template #icon><Icon name="pencil" /></template></Button></template>
        <template v-else-if="!line.newest && line.text !== ''"><CopyButton :value="line.text" :label="t('agents.chat.copy')" icon-only /><Verdict v-if="!isAsked(line) && line.now === 'done' && !line.message.request" :message="line.message" /></template>
      </template>
    </MessageList>
    <div v-if="!reading.missing.value" class="field"><TalkField ref="field" :thread="thread" :agent="agent" :chat="chat" @last="edit(lastWords?.id)" @task="taskText = $event; task = true" /></div>
    <RenameDialog v-model="renaming" :thread="thread" />
    <NewTask v-model="task" :agent="thread.agent" :text="taskText" />
  </section>
</template>

<style scoped>
.talk { display: flex; flex-direction: column; block-size: 100%; min-block-size: 0; container-type: inline-size; }
/* A line of text is as long in a wide pane as in a narrow one, and the field is as wide as what is written above it. */
.talk > .messages, .field { --ui-messages-p: max(var(--ui-page-p), calc((100cqi - 46rem) / 2)); }
.messages { flex: 1; min-block-size: 0; }
/* Two answers after another are two things. */
.messages[data-variant="turns"] :deep(.ui-message:not([data-first])) { margin-block-start: var(--ui-space-4); }
.who { display: flex; align-items: center; gap: var(--ui-space-2); margin: 0 0 var(--ui-space-1); }
.who > .ui-icon { color: var(--ui-muted); }
.who > strong { font-weight: var(--ui-weight-semibold); }
.who > time { color: var(--ui-muted); font-size: var(--ui-text-xs); }
/* Also where the list is narrow and would take a smaller room of its own. */
.messages :deep(.ui-messages__box) { --ui-messages-p: inherit; }
.field { flex: none; padding: var(--ui-space-2) var(--ui-messages-p) max(var(--ui-space-4), env(safe-area-inset-bottom, 0px)); }
.problem { margin: 0; padding: var(--ui-space-2) var(--ui-page-p); color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
